export const ADDRESS_KEY = 'gen3-to-bw.3ds-address'
export const DEFAULT_ADDRESS = '3ds-ftpd.local'

/** Address of the 3DS: the last one that worked, otherwise the name ftpd gives itself. */
export const savedAddress = () => localStorage.getItem(ADDRESS_KEY) || DEFAULT_ADDRESS
