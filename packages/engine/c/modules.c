/*
 * Loads Postgres' own loadable modules without a dynamic linker.
 *
 * The build links these modules into the server and renames each one's entry
 * points. It also renames Postgres' calls to dlopen() and its kin, so that they
 * reach the functions here, which look names up in a table that Build.ts writes.
 */
#include <stddef.h>
#include <string.h>

typedef struct Symbol
{
	const char *module;
	const char *name;
	void	   *address;
} Symbol;

/* Defines `static const Symbol symbols[]` and `static const char *const modules[]`. */
#include "wtpg_modules.h"

#define LENGTH(array) (sizeof(array) / sizeof((array)[0]))

static const char *
base_name(const char *path)
{
	const char *slash = strrchr(path, '/');

	return slash == NULL ? path : slash + 1;
}

void *
wtpg_dlopen(const char *path, int mode)
{
	const char *file = base_name(path);

	for (size_t i = 0; i < LENGTH(modules); i++)
	{
		size_t		length = strlen(modules[i]);

		if (strncmp(file, modules[i], length) == 0 &&
			(file[length] == '\0' || file[length] == '.'))
			return (void *) modules[i];
	}
	return NULL;
}

void *
wtpg_dlsym(void *restrict module, const char *restrict name)
{
	for (size_t i = 0; i < LENGTH(symbols); i++)
	{
		if (strcmp(symbols[i].module, (const char *) module) == 0 &&
			strcmp(symbols[i].name, name) == 0)
			return symbols[i].address;
	}
	return NULL;
}

int
wtpg_dlclose(void *module)
{
	return 0;
}

char *
wtpg_dlerror(void)
{
	return "this build has no such module";
}
