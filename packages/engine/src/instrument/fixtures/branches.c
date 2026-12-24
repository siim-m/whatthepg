#define LIMIT 5
#define FAIL(code) do { last_error = (code); return -1; } while (0)

typedef enum { FEW, MANY } Amount;
typedef enum { BACKWARD = -1, FORWARD = 1 } Direction;

typedef struct Scan
{
	int			position;
	unsigned int block;
	Direction	direction;
	Amount		amount;
} Scan;

extern int	__sigsetjmp(void *, int) __attribute__((returns_twice));

int last_error;

static int
double_it(int value)
{
	return value * 2;
}

double
judge(int count, double cost)
{
	Amount		amount = FEW;
	double		total = 0;

	if (count < 0)
		FAIL(7);
	if (count > LIMIT)
		amount = MANY;
	for (int i = 0; i < count; i++)
		total += cost;
	return amount == MANY ? double_it(count) : total;
}

unsigned int
advance(Scan *scan, unsigned int last, Direction direction)
{
	if (++scan->position > 3)
		scan->amount = MANY;
	if (scan->block != last)
		scan->block++;
	if (scan->block > last)
		scan->direction = direction;
	return scan->block;
}

typedef struct Header
{
	unsigned short flags;
	unsigned short flags2;
	unsigned int hashes[4];
} Header;

typedef struct Page
{
	int			kind;
	Header		header;
	Header	   *next;
} Page;

void
fill(Page *page, unsigned int *hash, int at, void *raw)
{
	Header		local;

	local.flags2 = 40000;
	page->header.flags2 = local.flags2;
	page->next->flags = 50000;
	page->header.hashes[at] = 3000000000u;
	*hash = 4000000000u;
	hash++;
	*hash = 1;
	((unsigned int *) raw)[at] = 5;
}

typedef union Token
{
	int			ival;
	const char *str;
} Token;

void
scan(Token *token, int value)
{
	Token		local;

	token->ival = value;
	local.ival = value;
	*token = local;
}

int
guard(void *place)
{
	if (__sigsetjmp(place, 0) == 0)
		return double_it(1);
	return 0;
}
