import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * A Server Component cannot pass a function to a Client Component (only
 * Server Actions cross that boundary): the page fails at render time with
 * "Functions cannot be passed directly to Client Components". Typecheck does
 * not see it, so this test reads every Server Component's JSX and fails on an
 * inline function given to a component imported from a 'use client' file.
 */

const SRC = resolve(__dirname, '..');

const files = new Map<string, string>();
(function walk(dir: string) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.tsx$/.test(name) && !/\.test\.tsx$/.test(name)) {
      files.set(full, readFileSync(full, 'utf8'));
    }
  }
})(SRC);

const isClient = (text: string) => /^\s*(['"])use client\1/m.test(text.slice(0, 300));

function resolveImport(from: string, spec: string) {
  let base: string;
  if (spec.startsWith('@/')) base = join(SRC, spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else return null;
  for (const candidate of [`${base}.tsx`, join(base, 'index.tsx')]) {
    if (files.has(candidate)) return candidate;
  }
  return null;
}

function violations(file: string, text: string) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const clientNames = new Set<string>();
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) {
      continue;
    }
    const target = resolveImport(file, statement.moduleSpecifier.text);
    if (!target || !isClient(files.get(target)!)) continue;
    const bindings = statement.importClause?.namedBindings;
    if (statement.importClause?.name) clientNames.add(statement.importClause.name.text);
    if (bindings && ts.isNamedImports(bindings)) {
      for (const element of bindings.elements) clientNames.add(element.name.text);
    }
  }
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      clientNames.has(node.tagName.getText(source).split('.')[0]!)
    ) {
      for (const attribute of node.attributes.properties) {
        if (!ts.isJsxAttribute(attribute)) continue;
        const value = attribute.initializer;
        if (
          value &&
          ts.isJsxExpression(value) &&
          value.expression &&
          (ts.isArrowFunction(value.expression) || ts.isFunctionExpression(value.expression))
        ) {
          const line = source.getLineAndCharacterOfPosition(attribute.getStart()).line + 1;
          found.push(
            `${relative(SRC, file)}:${line} <${node.tagName.getText(source)} ${attribute.name.getText(source)}={…}>`,
          );
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

describe('Server to Client Component props', () => {
  it('passes no inline functions to Client Components', () => {
    const found = [...files]
      .filter(([, text]) => !isClient(text))
      .flatMap(([file, text]) => violations(file, text));
    expect(found).toEqual([]);
  });
});
