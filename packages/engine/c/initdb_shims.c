/*
 * Lets Postgres' own initdb, compiled to WebAssembly, start the server under
 * Node.js: popen() and system() become child processes. Only the build uses it.
 */
#include <emscripten.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAX_PATH_LENGTH 256

static char write_command[4096];
static char write_path[MAX_PATH_LENGTH];

extern char **environ;

EM_JS(int, run_shell_with, (const char *command, char **environment), {
	const env = { ...process.env };
	for (let entry = environment >> 2; HEAPU32[entry] !== 0; entry++) {
		const text = UTF8ToString(HEAPU32[entry]);
		const equals = text.indexOf('=');
		const name = text.slice(0, equals);
		if (name.startsWith('PG') || name.startsWith('LC_')) env[name] = text.slice(equals + 1);
	}
	const result = require('node:child_process').spawnSync('/bin/sh', ['-c', UTF8ToString(command)], {
		stdio: 'inherit',
		env
	});
	return (result.status === null ? 255 : result.status) << 8;
});

EM_JS(int, process_id, (void), {
	return process.pid;
});

static int
run_shell(const char *command)
{
	return run_shell_with(command, environ);
}

int
system(const char *command)
{
	return run_shell(command);
}

FILE *
popen(const char *command, const char *mode)
{
	char		path[MAX_PATH_LENGTH];
	char		full[8192];

	snprintf(path, sizeof(path), "/tmp/wtpg-initdb-%d", process_id());
	if (mode[0] == 'w')
	{
		snprintf(write_command, sizeof(write_command), "%s", command);
		snprintf(write_path, sizeof(write_path), "%s", path);
		return fopen(path, "w");
	}
	snprintf(full, sizeof(full), "%s > %s", command, path);
	if (run_shell(full) != 0)
		return NULL;
	return fopen(path, "r");
}

int
pclose(FILE *stream)
{
	char		full[8192];

	fclose(stream);
	if (write_command[0] == '\0')
		return 0;
	snprintf(full, sizeof(full), "%s < %s", write_command, write_path);
	write_command[0] = '\0';
	return run_shell(full);
}
