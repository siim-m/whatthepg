/*
 * The few operating system calls that Postgres needs and Emscripten lacks.
 *
 * A browser tab is one process with one user, so shared memory is ordinary
 * memory and nobody is root. Where Emscripten has a version that misbehaves, the
 * build renames Postgres' calls to the wtpg_ functions here instead.
 */
#include <errno.h>
#include <stdbool.h>
#include <stdint.h>
#include <pwd.h>
#include <semaphore.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ipc.h>
#include <sys/shm.h>
#include <sys/time.h>
#include <unistd.h>

#define MAX_SEGMENTS 64
#define BROWSER_UID 1000

typedef struct Segment
{
	key_t		key;
	size_t		size;
	void	   *memory;
	int			attached;
} Segment;

static Segment segments[MAX_SEGMENTS];

int
shmget(key_t key, size_t size, int flags)
{
	for (int i = 0; i < MAX_SEGMENTS; i++)
	{
		if (segments[i].memory != NULL && segments[i].key == key && key != IPC_PRIVATE)
		{
			if ((flags & IPC_CREAT) && (flags & IPC_EXCL))
			{
				errno = EEXIST;
				return -1;
			}
			return i;
		}
	}
	if (!(flags & IPC_CREAT))
	{
		errno = ENOENT;
		return -1;
	}
	for (int i = 0; i < MAX_SEGMENTS; i++)
	{
		if (segments[i].memory == NULL)
		{
			void	   *memory = calloc(1, size > 0 ? size : 1);

			if (memory == NULL)
			{
				errno = ENOMEM;
				return -1;
			}
			segments[i] = (Segment) {.key = key, .size = size, .memory = memory};
			return i;
		}
	}
	errno = ENOSPC;
	return -1;
}

static Segment *
segment_by_id(int id)
{
	if (id < 0 || id >= MAX_SEGMENTS || segments[id].memory == NULL)
	{
		errno = EINVAL;
		return NULL;
	}
	return &segments[id];
}

void *
shmat(int id, const void *address, int flags)
{
	Segment    *segment = segment_by_id(id);

	if (segment == NULL)
		return (void *) -1;
	segment->attached++;
	return segment->memory;
}

int
shmdt(const void *address)
{
	for (int i = 0; i < MAX_SEGMENTS; i++)
	{
		if (segments[i].memory == address && address != NULL)
		{
			segments[i].attached--;
			return 0;
		}
	}
	errno = EINVAL;
	return -1;
}

int
shmctl(int id, int command, struct shmid_ds *status)
{
	Segment    *segment = segment_by_id(id);

	if (segment == NULL)
		return -1;
	if (command == IPC_RMID)
	{
		free(segment->memory);
		memset(segment, 0, sizeof(*segment));
	}
	else if (command == IPC_STAT)
	{
		memset(status, 0, sizeof(*status));
		status->shm_segsz = segment->size;
		status->shm_nattch = segment->attached;
	}
	return 0;
}

/* Under Node.js the files are real, and Postgres insists on owning them. */
uid_t
getuid(void)
{
	const char *uid = getenv("WTPG_UID");

	return uid == NULL ? BROWSER_UID : (uid_t) strtoul(uid, NULL, 10);
}

uid_t
geteuid(void)
{
	return getuid();
}

/* Emscripten's version finds no users. */
struct passwd *
wtpg_getpwuid(uid_t uid)
{
	static struct passwd user = {
		.pw_name = "postgres",
		.pw_dir = "/",
		.pw_shell = "/bin/sh"
	};

	user.pw_uid = uid;
	return &user;
}

/* driver.c delivers SIGALRM itself, from wtpg_tick(). */
int
setitimer(int which, const struct itimerval *restrict value, struct itimerval *restrict previous)
{
	return 0;
}

/*
 * Emscripten's munmap() copies a shared mapping back through the file descriptor
 * it was made from, even once that number belongs to another file. Postgres falls
 * back to shmget() when POSIX shared memory is missing.
 */
int
wtpg_shm_open(const char *name, int flags, mode_t mode)
{
	errno = ENOSYS;
	return -1;
}

/*
 * Emscripten's semaphores never run out. With one process nobody else can post,
 * so waiting on zero is a bug.
 */

int
wtpg_sem_init(sem_t *semaphore, int shared, unsigned int value)
{
	*(int *) semaphore = (int) value;
	return 0;
}

int
wtpg_sem_destroy(sem_t *semaphore)
{
	return 0;
}

int
wtpg_sem_trywait(sem_t *semaphore)
{
	int		   *value = (int *) semaphore;

	if (*value == 0)
	{
		errno = EAGAIN;
		return -1;
	}
	(*value)--;
	return 0;
}

int
wtpg_sem_wait(sem_t *semaphore)
{
	if (wtpg_sem_trywait(semaphore) != 0)
		abort();
	return 0;
}

int
wtpg_sem_post(sem_t *semaphore)
{
	(*(int *) semaphore)++;
	return 0;
}

/*
 * There are no other programs to run. initdb's server asks one which locales
 * there are, and reads that there are none.
 */

FILE *
wtpg_popen(const char *command, const char *mode)
{
	if (getenv("WTPG_SERVE") != NULL)
	{
		errno = ENOSYS;
		return NULL;
	}
	return fopen("/dev/null", mode);
}

int
wtpg_pclose(FILE *stream)
{
	return fclose(stream);
}

/*
 * The linker sends calls to Postgres' pg_strong_random() here. With WTPG_SEED set
 * the bytes repeat, so ANALYZE samples the same rows in every build and browser.
 */
extern bool __real_pg_strong_random(void *buffer, size_t length);

bool
__wrap_pg_strong_random(void *buffer, size_t length)
{
	static uint64_t state = 0;
	const char *seed = getenv("WTPG_SEED");
	unsigned char *bytes = buffer;

	if (seed == NULL)
		return __real_pg_strong_random(buffer, length);
	if (state == 0)
		state = strtoull(seed, NULL, 10) | 1;
	for (size_t i = 0; i < length; i++)
	{
		state ^= state << 13;
		state ^= state >> 7;
		state ^= state << 17;
		bytes[i] = (unsigned char) (state >> 32);
	}
	return true;
}
