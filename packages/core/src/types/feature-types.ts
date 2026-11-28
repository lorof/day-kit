import type { CalendarContext, CalendarViewDefinition, StateSliceDefinition } from './context-types'
import type { SelectionMode } from './selection-types'
import type { Simplify, UnionToIntersection } from './utility-types'

/**
 * Calendar-wide type parameters inferred from options and passed to every feature's type lambda.
 */
export interface CalendarTypeParams {
  readonly selectionMode: SelectionMode
}

/** The types a feature contributes to a calendar. */
export interface FeatureTypes {
  readonly options: object
  readonly state: object
  readonly api: object
  /** Union of view identifiers contributed by the feature (`never` for none). */
  readonly views: string
  /** Union of view models contributed by the feature (`never` for none). */
  readonly viewModel: object
}

/**
 * A type-level function from calendar type parameters to feature types.
 * Reference parameters through `this['params']` passed to a separate type alias.
 */
export interface FeatureTypeLambda {
  readonly params: CalendarTypeParams
  readonly output: FeatureTypes
}

interface FeatureTypeDefaults {
  readonly options: object
  readonly state: object
  readonly api: object
  readonly views: never
  readonly viewModel: never
}

type FillFeatureTypes<T extends Partial<FeatureTypes>> = {
  readonly [K in keyof FeatureTypes]: K extends keyof T
    ? Exclude<T[K], undefined>
    : FeatureTypeDefaults[K]
}

/** Feature types that do not depend on calendar type parameters. */
export interface StaticFeatureTypes<T extends Partial<FeatureTypes>> extends FeatureTypeLambda {
  readonly output: FillFeatureTypes<T>
}

export type ApplyFeatureTypes<
  TLambda extends FeatureTypeLambda,
  TParams extends CalendarTypeParams,
> = (TLambda & { readonly params: TParams })['output']

declare const featureTypesKey: unique symbol

type WideFeatureTypes<TTypes extends FeatureTypeLambda> = ApplyFeatureTypes<
  TTypes,
  CalendarTypeParams
>

/**
 * A composable calendar feature: a plain object, created with `defineFeature`.
 * Methods use method syntax so that features with different types compose in one array.
 */
export interface CalendarFeature<TTypes extends FeatureTypeLambda = FeatureTypeLambda> {
  readonly name: string
  readonly dependencies?: readonly AnyCalendarFeature[]
  readonly slices?: readonly StateSliceDefinition<
    unknown,
    unknown,
    WideFeatureTypes<TTypes>['options']
  >[]
  readonly views?: readonly CalendarViewDefinition<object, WideFeatureTypes<TTypes>['options']>[]
  /** Throws `CalendarConfigurationError` for invalid options. Called on create and on every options change. */
  validateOptions?(options: Readonly<WideFeatureTypes<TTypes>['options']>): void
  /** Creates instance methods. Must be cheap: compute models lazily inside the methods. */
  createApi?(
    context: CalendarContext<WideFeatureTypes<TTypes>['options']>,
  ): WideFeatureTypes<TTypes>['api']
  /** Phantom type carrier; never present at runtime. */
  readonly [featureTypesKey]?: TTypes
}

export type AnyCalendarFeature = CalendarFeature

export type FeatureLambdaOf<TFeature> =
  TFeature extends CalendarFeature<infer TLambda> ? TLambda : never

type FeatureOutputs<
  TFeatures extends readonly AnyCalendarFeature[],
  TParams extends CalendarTypeParams,
> = {
  [K in keyof TFeatures]: ApplyFeatureTypes<FeatureLambdaOf<TFeatures[K]>, TParams>
}[number]

type MergeOutputs<TOutputs, K extends 'options' | 'state' | 'api'> = UnionToIntersection<
  TOutputs extends FeatureTypes ? TOutputs[K] : never
>

type UnionOutputs<TOutputs, K extends 'views' | 'viewModel'> = TOutputs extends FeatureTypes
  ? TOutputs[K]
  : never

export type FeatureOptionsOf<
  TFeatures extends readonly AnyCalendarFeature[],
  TParams extends CalendarTypeParams,
> = MergeOutputs<FeatureOutputs<TFeatures, TParams>, 'options'>

export type FeatureStateOf<
  TFeatures extends readonly AnyCalendarFeature[],
  TParams extends CalendarTypeParams,
> = Simplify<MergeOutputs<FeatureOutputs<TFeatures, TParams>, 'state'>>

export type FeatureApiOf<
  TFeatures extends readonly AnyCalendarFeature[],
  TParams extends CalendarTypeParams,
> = MergeOutputs<FeatureOutputs<TFeatures, TParams>, 'api'>

export type FeatureViewsOf<
  TFeatures extends readonly AnyCalendarFeature[],
  TParams extends CalendarTypeParams,
> = UnionOutputs<FeatureOutputs<TFeatures, TParams>, 'views'>

export type FeatureViewModelOf<
  TFeatures extends readonly AnyCalendarFeature[],
  TParams extends CalendarTypeParams,
> = UnionOutputs<FeatureOutputs<TFeatures, TParams>, 'viewModel'>
