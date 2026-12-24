#define LIMIT 5
#define FAIL(code) do { last_error = (code); return -1; } while (0)

typedef enum { FEW, MANY } Amount;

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
