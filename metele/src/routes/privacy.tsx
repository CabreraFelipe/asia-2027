import { Link } from "react-router";
import { Card, Wordmark } from "../ui";

// Public page: Google requires a privacy policy to publish the sign-in.
export function Privacy() {
  return (
    <main className="mx-auto grid max-w-2xl gap-6 px-4 py-10">
      <Link to="/entrar" aria-label="Metele, volver al ingreso">
        <Wordmark />
      </Link>
      <Card title="Política de privacidad">
        <div className="grid gap-4 text-soft [&_h3]:font-bold [&_h3]:text-ink">
          <p>Última actualización: 14 de diciembre de 2026 (coach con IA).</p>
          <p>
            Metele es una app personal para registrar alimentación, entrenamiento, salud y progreso. Esta página explica qué datos guarda, para qué y cómo
            pedir que se borren.
          </p>
          <h3>Qué datos guardamos</h3>
          <ul className="list-disc space-y-1 pl-5">
            <li>De tu cuenta de Google: tu email, tu nombre y un identificador de la cuenta. No pedimos acceso a nada más de Google.</li>
            <li>Lo que cargás vos: pesajes y medidas, comidas, entrenamientos, notas, metas y fotos de progreso.</li>
            <li>Tu perfil para calcular la meta: sexo biológico, año de nacimiento, altura, nivel de actividad y objetivo.</li>
            <li>Si conectás Apple Health con Health Auto Export: los datos diarios que esa app envíe (pasos, sueño, frecuencia cardíaca, peso y similares).</li>
          </ul>
          <h3>Para qué los usamos</h3>
          <p>Solo para mostrártelos a vos dentro de la app. No los vendemos, no los compartimos con terceros y no los usamos para publicidad.</p>
          <h3>Dónde se guardan</h3>
          <p>
            En Cloudflare (base de datos D1 y almacenamiento R2), cifrados en tránsito y en reposo. Cada cuenta ve únicamente sus propios datos. Las fotos
            nunca son públicas.
          </p>
          <h3>Coach con inteligencia artificial</h3>
          <p>
            Cuando pedís una revisión al coach, un resumen de tus últimas 4 semanas (perfil, pesajes, lo que comiste, cumplimiento y pasos) se procesa con
            Workers AI, el servicio de inteligencia artificial de Cloudflare, el mismo proveedor donde ya se guardan tus datos. No se envía a nadie más y
            Cloudflare no lo usa para entrenar modelos. La propuesta solo cambia tu meta si la aprobás.
          </p>
          <h3>Borrar tus datos</h3>
          <p>
            Escribí a <a className="text-accent underline" href="mailto:orbeliving@gmail.com">orbeliving@gmail.com</a> desde el email de tu cuenta y borramos tu
            cuenta y todos sus datos.
          </p>
        </div>
      </Card>
    </main>
  );
}
