// SYNC: Postgres' configure links these files of the release into the build under other names.
const releaseNames = new Map([
  ['src/backend/port/pg_sema.c', 'src/backend/port/posix_sema.c'],
  ['src/backend/port/pg_shmem.c', 'src/backend/port/sysv_shmem.c'],
]);

/** What the release calls a file that was compiled. */
export const releaseName = (file: string): string => releaseNames.get(file) ?? file;
