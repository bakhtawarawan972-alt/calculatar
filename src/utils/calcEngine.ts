/**
 * Safe mathematical expression evaluator (Shunting-yard algorithm, no eval()).
 * Supports basic arithmetic, percentages, parentheses, powers, and scientific functions.
 */

type TokenType = 'number' | 'operator' | 'function' | 'lparen' | 'rparen' | 'constant';

interface Token {
  type: TokenType;
  value: string;
}

const PRECEDENCE: Record<string, number> = {
  '+': 1,
  '-': 1,
  '*': 2,
  '/': 2,
  '%': 2,
  '^': 3,
  'u-': 4, // unary minus
};

const RIGHT_ASSOC = new Set(['^', 'u-']);

const FUNCTIONS = new Set(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'log', 'ln', 'sqrt', 'abs']);

function normalizeExpression(raw: string): string {
  return raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\(/g, 'sqrt(')
    .replace(/√(\d+(\.\d+)?)/g, 'sqrt($1)')
    .replace(/\s+/g, '');
}

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    // Numbers (including decimal)
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(expr[i + 1] || ''))) {
      let numStr = '';
      let dotCount = 0;
      while (i < expr.length && (/\d/.test(expr[i]) || expr[i] === '.')) {
        if (expr[i] === '.') dotCount++;
        if (dotCount > 1) throw new Error('Invalid number');
        numStr += expr[i];
        i++;
      }
      tokens.push({ type: 'number', value: numStr });
      continue;
    }

    // Identifiers (functions or constants)
    if (/[a-zA-Z]/.test(ch)) {
      let ident = '';
      while (i < expr.length && /[a-zA-Z]/.test(expr[i])) {
        ident += expr[i];
        i++;
      }
      const lower = ident.toLowerCase();
      if (lower === 'pi' || lower === 'e') {
        tokens.push({ type: 'constant', value: lower });
      } else if (FUNCTIONS.has(lower)) {
        tokens.push({ type: 'function', value: lower });
      } else {
        throw new Error(`Unknown identifier: ${ident}`);
      }
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }

    if (ch === '!') {
      // Handle postfix factorial directly by rewriting last token group when numeric
      const prev = tokens[tokens.length - 1];
      if (!prev || (prev.type !== 'number' && prev.type !== 'constant' && prev.type !== 'rparen')) {
        throw new Error('Invalid factorial');
      }
      // Represent factorial as a single-arg function wrapping simple number
      if (prev.type === 'number' || prev.type === 'constant') {
        tokens.pop();
        tokens.push({ type: 'function', value: 'fact' });
        tokens.push({ type: 'lparen', value: '(' });
        tokens.push(prev);
        tokens.push({ type: 'rparen', value: ')' });
      } else {
        throw new Error('Complex factorial not supported');
      }
      i++;
      continue;
    }

    if ('+-*/^%'.includes(ch)) {
      tokens.push({ type: 'operator', value: ch });
      i++;
      continue;
    }

    throw new Error(`Unexpected symbol: ${ch}`);
  }

  // Insert implicit multiplication (e.g., 2pi -> 2*pi, 2(3) -> 2*(3), )( -> )*()
  const expanded: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const curr = tokens[idx];
    const prev = expanded[expanded.length - 1];
    if (prev) {
      const prevValueLike = prev.type === 'number' || prev.type === 'constant' || prev.type === 'rparen';
      const currStartLike = curr.type === 'lparen' || curr.type === 'function' || curr.type === 'constant';
      if (prevValueLike && currStartLike) {
        expanded.push({ type: 'operator', value: '*' });
      }
    }
    expanded.push(curr);
  }

  // Detect unary minus
  const processed: Token[] = [];
  for (let idx = 0; idx < expanded.length; idx++) {
    const curr = expanded[idx];
    const prev = processed[processed.length - 1];
    if (
      curr.type === 'operator' &&
      curr.value === '-' &&
      (!prev || prev.type === 'operator' || prev.type === 'lparen')
    ) {
      processed.push({ type: 'operator', value: 'u-' });
    } else if (
      curr.type === 'operator' &&
      curr.value === '+' &&
      (!prev || prev.type === 'operator' || prev.type === 'lparen')
    ) {
      // Skip unary plus
      continue;
    } else {
      processed.push(curr);
    }
  }

  // Handle percentage shorthand: e.g., 50% -> 0.5, 200+10% -> 200+(200*0.1)
  const finalTokens: Token[] = [];
  for (let idx = 0; idx < processed.length; idx++) {
    const curr = processed[idx];
    if (curr.type === 'operator' && curr.value === '%') {
      const next = processed[idx + 1];
      const isPostfix =
        !next || next.type === 'operator' || next.type === 'rparen';
      if (isPostfix) {
        // Transform previous value into (val / 100)
        finalTokens.push({ type: 'operator', value: '/' });
        finalTokens.push({ type: 'number', value: '100' });
        continue;
      }
    }
    finalTokens.push(curr);
  }

  return finalTokens;
}

function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || Math.floor(n) !== n || n > 170) {
    throw new Error('Invalid factorial');
  }
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

function toRpn(tokens: Token[]): Token[] {
  const output: Token[] = [];
  const opStack: Token[] = [];

  for (const token of tokens) {
    if (token.type === 'number' || token.type === 'constant') {
      output.push(token);
    } else if (token.type === 'function') {
      opStack.push(token);
    } else if (token.type === 'operator') {
      while (opStack.length > 0) {
        const top = opStack[opStack.length - 1];
        if (top.type === 'function') {
          output.push(opStack.pop()!);
        } else if (
          top.type === 'operator' &&
          (PRECEDENCE[top.value] > PRECEDENCE[token.value] ||
            (PRECEDENCE[top.value] === PRECEDENCE[token.value] && !RIGHT_ASSOC.has(token.value)))
        ) {
          output.push(opStack.pop()!);
        } else {
          break;
        }
      }
      opStack.push(token);
    } else if (token.type === 'lparen') {
      opStack.push(token);
    } else if (token.type === 'rparen') {
      while (opStack.length > 0 && opStack[opStack.length - 1].type !== 'lparen') {
        output.push(opStack.pop()!);
      }
      if (opStack.length === 0) throw new Error('Mismatched parentheses');
      opStack.pop(); // pop '('
      if (opStack.length > 0 && opStack[opStack.length - 1].type === 'function') {
        output.push(opStack.pop()!);
      }
    }
  }

  while (opStack.length > 0) {
    const top = opStack.pop()!;
    if (top.type === 'lparen' || top.type === 'rparen') {
      throw new Error('Mismatched parentheses');
    }
    output.push(top);
  }

  return output;
}

export function evaluateExpression(raw: string, useDegrees = true): number {
  const normalized = normalizeExpression(raw);
  if (!normalized) return 0;

  // Balance trailing open parentheses softly for better UX
  let openCount = 0;
  for (const ch of normalized) {
    if (ch === '(') openCount++;
    if (ch === ')') openCount = Math.max(0, openCount - 1);
  }
  const balanced = normalized + ')'.repeat(openCount);

  const tokens = tokenize(balanced);
  const rpn = toRpn(tokens);
  const stack: number[] = [];

  for (const token of rpn) {
    if (token.type === 'number') {
      stack.push(Number(token.value));
    } else if (token.type === 'constant') {
      stack.push(token.value === 'pi' ? Math.PI : Math.E);
    } else if (token.type === 'operator') {
      if (token.value === 'u-') {
        const a = stack.pop();
        if (a === undefined) throw new Error('Syntax error');
        stack.push(-a);
      } else {
        const b = stack.pop();
        const a = stack.pop();
        if (a === undefined || b === undefined) throw new Error('Syntax error');
        switch (token.value) {
          case '+':
            stack.push(a + b);
            break;
          case '-':
            stack.push(a - b);
            break;
          case '*':
            stack.push(a * b);
            break;
          case '/':
            if (b === 0) throw new Error('Cannot divide by 0');
            stack.push(a / b);
            break;
          case '%':
            stack.push(a % b);
            break;
          case '^':
            stack.push(Math.pow(a, b));
            break;
        }
      }
    } else if (token.type === 'function') {
      const a = stack.pop();
      if (a === undefined) throw new Error('Syntax error');
      const toRad = (deg: number) => (deg * Math.PI) / 180;
      const toDeg = (rad: number) => (rad * 180) / Math.PI;
      switch (token.value) {
        case 'sin':
          stack.push(Math.sin(useDegrees ? toRad(a) : a));
          break;
        case 'cos':
          stack.push(Math.cos(useDegrees ? toRad(a) : a));
          break;
        case 'tan':
          stack.push(Math.tan(useDegrees ? toRad(a) : a));
          break;
        case 'asin':
          stack.push(useDegrees ? toDeg(Math.asin(a)) : Math.asin(a));
          break;
        case 'acos':
          stack.push(useDegrees ? toDeg(Math.acos(a)) : Math.acos(a));
          break;
        case 'atan':
          stack.push(useDegrees ? toDeg(Math.atan(a)) : Math.atan(a));
          break;
        case 'log':
          if (a <= 0) throw new Error('Invalid input');
          stack.push(Math.log10(a));
          break;
        case 'ln':
          if (a <= 0) throw new Error('Invalid input');
          stack.push(Math.log(a));
          break;
        case 'sqrt':
          if (a < 0) throw new Error('Invalid input');
          stack.push(Math.sqrt(a));
          break;
        case 'abs':
          stack.push(Math.abs(a));
          break;
        case 'fact':
          stack.push(factorial(a));
          break;
      }
    }
  }

  if (stack.length !== 1 || !Number.isFinite(stack[0])) {
    throw new Error('Math error');
  }

  // Mitigate IEEE-754 noise (e.g. 0.1 + 0.2 = 0.30000000000000004)
  const val = stack[0];
  if (Math.abs(val) < 1e-14) return 0;
  return Number(val.toPrecision(12));
}

export function formatResultNumber(num: number): string {
  if (!Number.isFinite(num)) return 'Error';
  const abs = Math.abs(num);
  if (abs !== 0 && (abs >= 1e12 || abs < 1e-7)) {
    return num.toExponential(6).replace(/\.?0+e/, 'e');
  }
  const rounded = Number(num.toPrecision(12));
  const [intPart, decPart] = rounded.toString().split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart ? `${formattedInt}.${decPart}` : formattedInt;
}

export function formatLiveExpression(expr: string): string {
  if (!expr) return '0';
  return expr.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−');
}
