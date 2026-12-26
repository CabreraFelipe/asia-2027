import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import type { MeasuredPerformanceDetail, MeasuredPerformanceOption, PerformanceDetail, PerformanceOption } from "../../../shared/gym-performance";
import { MEASUREMENT_LABELS, type ExerciseMeasurement } from "../../../shared/gym-measurements";
import { measurementText } from "./model";
import { useAccountApi } from "../../account";
import { AppIcon } from "../../icons";
import { Button, Card, Field, Status } from "../../ui";

type Load<T> = { kind:"loading" } | {kind:"error"} | {kind:"ready"; data:T};
const kg=(value:number)=>`${value.toLocaleString("es-UY",{maximumFractionDigits:2})} kg`;
const count=(value:number)=>value.toLocaleString("es-UY");
const dayLabel=(day:string,year=false)=>new Date(day+"T12:00:00").toLocaleDateString("es-UY",{day:"numeric",month:"short",...(year?{year:"numeric"}:{})});
const detailHref=(option:PerformanceOption,q:string)=>{
  const params=new URLSearchParams(q?{q}:{});
  if(option.exerciseId!==null)params.set("exerciseId",option.exerciseId);else params.set("exercise",option.name);
  return `/gym/rendimiento?${params}`;
};
function usePerformance<T>(path:string) {
  const api=useAccountApi();
  const [load,setLoad]=useState<Load<T>>({kind:"loading"});
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    const abort=new AbortController();
    setLoad({kind:"loading"});
    api<T>(path,{signal:abort.signal}).then(data=>{if(!abort.signal.aborted)setLoad({kind:"ready",data});},()=>{if(!abort.signal.aborted)setLoad({kind:"error"});});
    return ()=>abort.abort();
  },[api,path,retry]);
  return {load,retry:()=>setRetry(n=>n+1)};
}
function PerformanceList({q,onSearch}:{q:string;onSearch:(q:string)=>void}) {
  const [search,setSearch]=useState(q);
  const {load,retry}=usePerformance<{options:PerformanceOption[];more:boolean}>(`/gym/performance?q=${encodeURIComponent(q)}`);
  return <>
    <form onSubmit={e=>{e.preventDefault();onSearch(search.trim());}} className="flex min-w-0 items-end gap-2">
      <div className="min-w-0 flex-1"><Field id="performance-search" label="Buscar ejercicio" type="search" maxLength={200} value={search} onChange={e=>setSearch(e.target.value)} /></div>
      <Button type="submit" variant="ghost">Buscar</Button>
    </form>
    {load.kind==="loading"&&<Status>Cargando rendimiento…</Status>}
    {load.kind==="error"&&<><Status tone="error">No pudimos cargar el rendimiento.</Status><Button variant="ghost" onClick={retry}>Reintentar</Button></>}
    {load.kind==="ready"&&<>
      {!load.data.options.length&&<Card><p className="text-soft">{q?"No encontramos ejercicios con esa búsqueda.":"Todavía no tenés series registradas."}</p></Card>}
      {load.data.options.length>0&&<ul className="grid gap-2">
        {load.data.options.map(option=><li key={JSON.stringify([option.exerciseId,option.exerciseId===null?option.name:""])}>
          <Link to={detailHref(option,q)} className="flex min-h-16 min-w-0 items-center gap-3 rounded-xl border border-line bg-card p-3 hover:border-accent">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-night text-accent"><AppIcon name="dumbbell" /></span>
            <span className="min-w-0 flex-1"><span className="block break-words font-bold">{option.name}</span><span className="block text-xs text-soft">{option.exerciseId?"De mis ejercicios":"Registrado por nombre"} · {dayLabel(option.lastDay,true)}</span>{option.technique&&<span className="block break-words text-xs text-soft">{option.technique}</span>}</span>
            <span className="shrink-0 text-right"><span className="block font-bold tabular-nums">{kg(option.maxKg)}</span><span className="text-xs text-soft">Mayor carga</span></span>
            <AppIcon name="chevron-right" className="shrink-0 text-soft" />
          </Link>
        </li>)}
      </ul>}
      {load.data.more&&<p className="text-sm text-soft">Mostramos 50 ejercicios. Buscá uno por nombre.</p>}
    </>}
  </>;
}
function ExercisePerformance({path}:{path:string}) {
  const {load,retry}=usePerformance<PerformanceDetail>(path);
  const [expanded,setExpanded]=useState(false);
  if(load.kind==="loading")return <Status>Cargando ejercicio…</Status>;
  if(load.kind==="error")return <><Status tone="error">No pudimos cargar el ejercicio.</Status><Button variant="ghost" onClick={retry}>Reintentar</Button></>;
  const data=load.data;
  const latest=data.history[0];
  if(!latest||data.maxKg===null)return <Card><p className="text-soft">No hay registros de este ejercicio.</p></Card>;
  const bars=data.history.slice(0,12).toReversed();
  const peak=Math.max(...bars.map(x=>x.maxKg));
  const top=Math.max(1,peak);
  return <>
    <h2 className="break-words text-xl font-extrabold">{data.name}</h2>
    <div className="grid min-w-0 grid-cols-2 gap-2">
      <Card><p className="text-sm text-soft">Mayor carga registrada</p><p className="mt-1 text-xl font-extrabold tabular-nums text-accent">{kg(data.maxKg)}</p></Card>
      <Card><p className="text-sm text-soft">Última carga máxima</p><p className="mt-1 text-xl font-extrabold tabular-nums">{kg(latest.maxKg)}</p><p className="text-xs text-soft">{dayLabel(latest.date,true)}</p></Card>
    </div>
    <Card title="Evolución de la carga">
      <p className="text-xs text-soft">Últimos {bars.length} {bars.length===1?"día con datos":"días con datos"}</p>
      <div className="mt-2 text-xs text-soft text-right">{kg(peak)}</div>
      <div role="img" aria-label={bars.map(x=>`${dayLabel(x.date,true)}: ${kg(x.maxKg)}`).join("; ")} className="flex h-32 items-end gap-1 border-b border-line">
        {bars.map(x=><div key={x.date} className="flex h-full min-w-0 flex-1 items-end"><div title={`${dayLabel(x.date)}: ${kg(x.maxKg)}`} className="w-full rounded-t bg-accent" style={{height:`${100*x.maxKg/top}%`}} /></div>)}
      </div>
      <div className="mt-1 flex justify-between text-xs text-soft"><span>{dayLabel(bars[0]!.date)}</span><span>{dayLabel(latest.date)}</span></div>
    </Card>
    <Card title="Registros por día">
      <p className="text-xs text-soft">{data.days} {data.days===1?"día registrado":"días registrados"} · Solo series efectivas hechas</p>
      <ul className="mt-2 divide-y divide-line">
        {data.history.slice(0,expanded?30:8).map(x=><li key={x.date} className="flex items-center justify-between gap-2 py-3">
          <span><span className="block font-bold">{dayLabel(x.date,true)}</span><span className="text-xs text-soft">{count(x.sets)} {x.sets===1?"serie":"series"} · {count(x.reps)} reps</span></span><span className="font-bold tabular-nums">{kg(x.maxKg)}</span>
        </li>)}
      </ul>
      {data.history.length>8&&<Button type="button" variant="ghost" onClick={()=>setExpanded(!expanded)}>{expanded?"Ver menos":`Ver últimos ${data.history.length} días con datos`}</Button>}
    </Card>
  </>;
}
function listHref(measured:boolean,q:string) {
  const params=new URLSearchParams();
  if(measured)params.set("view","measured");
  if(q)params.set("q",q);
  return `/gym/rendimiento${params.size?`?${params}`:""}`;
}
function measuredHref(option:MeasuredPerformanceOption,q:string) {
  const params=new URLSearchParams({view:"measured",mode:option.mode});
  if(q)params.set("q",q);
  if(option.exerciseId!==null)params.set("exerciseId",option.exerciseId);else params.set("exercise",option.name);
  return `/gym/rendimiento?${params}`;
}
function MeasuredList({q,onSearch}:{q:string;onSearch:(q:string)=>void}) {
  const [search,setSearch]=useState(q);
  const {load,retry}=usePerformance<{options:MeasuredPerformanceOption[];more:boolean}>(`/gym/performance/measured?q=${encodeURIComponent(q)}`);
  return <>
    <form onSubmit={e=>{e.preventDefault();onSearch(search.trim());}} className="flex min-w-0 items-end gap-2">
      <div className="min-w-0 flex-1"><Field id="measured-search" label="Buscar ejercicio" type="search" maxLength={200} value={search} onChange={e=>setSearch(e.target.value)} /></div>
      <Button type="submit" variant="ghost">Buscar</Button>
    </form>
    {load.kind==="loading"&&<Status>Cargando mediciones…</Status>}
    {load.kind==="error"&&<><Status tone="error">No pudimos cargar las mediciones.</Status><Button variant="ghost" onClick={retry}>Reintentar</Button></>}
    {load.kind==="ready"&&<>
      {!load.data.options.length&&<Card><p className="text-soft">{q?"No encontramos ejercicios con esa búsqueda.":"Todavía no tenés mediciones registradas."}</p></Card>}
      {load.data.options.length>0&&<ul className="grid gap-2">
        {load.data.options.map(option=><li key={JSON.stringify([option.exerciseId,option.exerciseId===null?option.name:"",option.mode])}>
          <Link to={measuredHref(option,q)} className="flex min-h-16 min-w-0 items-center gap-3 rounded-xl border border-line bg-card p-3 hover:border-accent">
            <span className="min-w-0 flex-1">
              <span className="block break-words font-bold">{option.name}</span>
              <span className="block text-sm text-accent">{MEASUREMENT_LABELS[option.mode]}</span>
              <span className="block text-xs text-soft">{option.exerciseId?"De mis ejercicios":"Registrado por nombre"} · {dayLabel(option.lastDay,true)}</span>
              {option.technique&&<span className="block break-words text-xs text-soft">{option.technique}</span>}
            </span>
            <span className="shrink-0 text-right"><span className="block font-bold tabular-nums">{count(option.records)}</span><span className="text-xs text-soft">{option.records===1?"registro":"registros"}</span></span>
            <AppIcon name="chevron-right" className="shrink-0 text-soft" />
          </Link>
        </li>)}
      </ul>}
      {load.data.more&&<p className="text-sm text-soft">Mostramos 50 opciones. Buscá un ejercicio por nombre.</p>}
    </>}
  </>;
}
function accuracy(m:ExerciseMeasurement) {
  return m.mode==="attempts-successes"&&m.attempts&&m.successes!==null
    ? `${(100*m.successes/m.attempts).toLocaleString("es-UY",{maximumFractionDigits:1})} % de aciertos` : null;
}
function MeasuredExercise({path}:{path:string}) {
  const {load,retry}=usePerformance<MeasuredPerformanceDetail>(path);
  const [visible,setVisible]=useState(8);
  if(load.kind==="loading")return <Status>Cargando ejercicio…</Status>;
  if(load.kind==="error")return <><Status tone="error">No pudimos cargar el ejercicio.</Status><Button variant="ghost" onClick={retry}>Reintentar</Button></>;
  const data=load.data,latest=data.history[0];
  if(!latest)return <Card><p className="text-soft">No hay registros de este ejercicio.</p></Card>;
  const days=Map.groupBy(data.history.slice(0,visible),row=>row.date);
  return <>
    <div><h2 className="break-words text-xl font-extrabold">{data.name}</h2><p className="text-sm text-soft">{MEASUREMENT_LABELS[data.mode]}</p></div>
    <Card title="Última medición">
      <p className="break-words text-2xl font-extrabold tabular-nums text-accent">{measurementText(latest.measurement)}</p>
      {accuracy(latest.measurement)&&<p className="mt-1 text-sm">{accuracy(latest.measurement)}</p>}
      <p className="mt-1 text-xs text-soft">{dayLabel(latest.date,true)}</p>
    </Card>
    <Card title="Historial">
      <p className="text-sm text-soft">{count(data.records)} {data.records===1?"registro":"registros"}</p>
      {[...days].map(([date,rows])=><section key={date} className="mt-4">
        <h3 className="text-sm font-bold text-soft">{dayLabel(date,true)}</h3>
        <ul className="mt-1 divide-y divide-line">{rows.map(row=><li key={row.id} className="min-w-0 py-2">
          <p className="break-words font-bold tabular-nums">{measurementText(row.measurement)}</p>
          {accuracy(row.measurement)&&<p className="text-xs text-soft">{accuracy(row.measurement)}</p>}
        </li>)}</ul>
      </section>)}
      {visible<data.history.length&&<Button type="button" variant="ghost" className="mt-2 w-full" onClick={()=>setVisible(n=>n+20)}>Ver más registros</Button>}
      {data.records>data.history.length&&<p className="mt-2 text-xs text-soft">Mostramos los últimos {data.history.length} registros.</p>}
    </Card>
  </>;
}
export function GymPerformance() {
  const [params,setParams]=useSearchParams();
  const q=params.get("q")??"",id=params.get("exerciseId"),name=params.get("exercise");
  const measured=params.get("view")==="measured";
  const selected=id!==null||name!==null;
  const identity=id!==null?`exerciseId=${encodeURIComponent(id)}`:`exercise=${encodeURIComponent(name??"")}`;
  const path=measured?`/gym/performance/measured/detail?${identity}&mode=${encodeURIComponent(params.get("mode")??"")}`:`/gym/performance/detail?${identity}`;
  const onSearch=(value:string)=>setParams(new URLSearchParams({...(measured?{view:"measured"}:{}),...(value?{q:value}:{})}));
  return <>
    <h1 className="text-3xl font-extrabold">Rendimiento</h1>
    {selected?<Link to={listHref(measured,q)} className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold text-soft"><AppIcon name="chevron-left" /> Volver a ejercicios</Link>:
      <nav aria-label="Tipo de rendimiento" className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-night p-1">
        {([[false,"Peso y reps"],[true,"Otras mediciones"]] as const).map(([isMeasured,label])=><Link key={String(isMeasured)} to={listHref(Boolean(isMeasured),q)} aria-current={measured===isMeasured?"page":undefined} className={`flex min-h-11 items-center justify-center rounded-lg px-2 text-center text-sm font-bold transition-colors ${measured===isMeasured?"bg-accent text-night":"text-soft hover:bg-card"}`}>{label}</Link>)}
      </nav>}
    {selected?(measured?<MeasuredExercise key={path} path={path} />:<ExercisePerformance key={path} path={path} />):(measured?<MeasuredList key={`measured:${q}`} q={q} onSearch={onSearch} />:<PerformanceList key={`strength:${q}`} q={q} onSearch={onSearch} />)}
  </>;
}
