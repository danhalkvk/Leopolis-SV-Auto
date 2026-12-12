import type { Access, FieldAccess } from 'payload'

/** Будь-хто, навіть незалогінений відвідувач сайту. */
export const anyone: Access = () => true

/** Лише залогінений користувач адмінки (зараз усі користувачі — адміністратори). */
export const isLoggedIn: Access = ({ req }) => Boolean(req.user)

/** Для полів: бачить і змінює лише залогінений користувач. Публічне API таких полів не віддає. */
export const adminOnlyField: FieldAccess = ({ req }) => Boolean(req.user)
