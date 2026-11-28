export type Updater<T> = T | ((previous: T) => T)

export type UnionToIntersection<U> = (U extends unknown ? (value: U) => void : never) extends (
  value: infer I,
) => void
  ? I
  : never

/** Flattens an intersection for readable hover types. */
export type Simplify<T> = { [K in keyof T]: T[K] }
