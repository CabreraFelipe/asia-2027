import { z } from "zod";
import { measurementModeInput, type ExerciseMeasurement, type MeasurementMode } from "./gym-measurements";

const identity = z.string().min(1).max(200).refine(value => value.trim().length > 0);
export const measuredReferenceInput = z.union([
  z.strictObject({exerciseId:identity,mode:measurementModeInput}),
  z.strictObject({name:identity,mode:measurementModeInput}),
]);
export const measuredReferenceRequest = z.strictObject({
  day:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value),
  references:z.array(measuredReferenceInput).min(1).max(60),
});
export type MeasuredReference = z.infer<typeof measuredReferenceInput>;
export type MeasuredReferenceRequest = z.infer<typeof measuredReferenceRequest>;
export function measuredReferenceFor(exercise:{name:string;exerciseId?:string|null;tracking?:MeasurementMode|null}):MeasuredReference|null {
  if(!exercise.tracking)return null;
  return exercise.exerciseId!==null&&exercise.exerciseId!==undefined
    ?{exerciseId:exercise.exerciseId,mode:exercise.tracking}:{name:exercise.name,mode:exercise.tracking};
}
export function measuredReferenceKey(reference:MeasuredReference) {
  return JSON.stringify([reference.mode,"exerciseId" in reference?"id":"name","exerciseId" in reference?reference.exerciseId:reference.name]);
}
export function distinctMeasuredReferences(references:readonly MeasuredReference[]) {
  return [...new Map(references.map(reference=>[measuredReferenceKey(reference),reference])).entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,reference])=>reference);
}
export type MeasuredReferenceWorkout = {
  sessionId:string;
  date:string;
  total:number;
  measurements:ExerciseMeasurement[]; // Latest first; up to 12 completed effective measurements.
};
export type MeasuredReferenceResponse = {
  results:{reference:MeasuredReference;workout:MeasuredReferenceWorkout|null}[];
};
