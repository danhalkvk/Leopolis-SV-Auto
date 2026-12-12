import { BODY_TYPES, DRIVES, FUEL_TYPES, GEARBOXES } from '../collections/Cars'

// Підписи значень переліків (у БД — латиниця, на сайті — українською).
const toMap = (list: readonly { label: string; value: string }[]) =>
  Object.fromEntries(list.map((o) => [o.value, o.label])) as Record<string, string>

export const FUEL_LABELS = toMap(FUEL_TYPES)
export const GEARBOX_LABELS = toMap(GEARBOXES)
export const DRIVE_LABELS = toMap(DRIVES)
export const BODY_LABELS = toMap(BODY_TYPES)

export const FUEL_OPTIONS = FUEL_TYPES
export const GEARBOX_OPTIONS = GEARBOXES
export const DRIVE_OPTIONS = DRIVES
export const BODY_OPTIONS = BODY_TYPES
