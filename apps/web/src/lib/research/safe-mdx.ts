/**
 * Safe MDX for research articles. Runs on the server, at build time.
 *
 * An article may contain markdown and the components named below, written with no attributes.
 * Everything else stops the build with a message that names the file:
 * raw HTML, import and export lines, JavaScript in braces, unknown components,
 * and links or images that point anywhere unexpected.
 *
 * The check walks the syntax tree that the MDX parser produces. It does not search text.
 * This file has no "@/..." imports, so a plain Node script can load it for testing.
 */

import fs from 'node:fs';
import path from 'node:path';
import { evaluate } from '@mdx-js/mdx';
import * as runtime from 'react/jsx-runtime';
import remarkGfm from 'remark-gfm';

import type { ResearchHeading } from './types';

/** The only components an article may use. Each one is built in components/research/article. */
export const ALLOWED_COMPONENTS = [
  'KeyTakeaways',
  'CompanySnapshot',
  'FinancialQualityTable',
  'WorkedCalculation',
  'KeyValueData',
  'ComparisonTable',
  'FinancialTable',
  'MechanismStrip',
  'FactInferenceBox',
  'SourceBox',
  'RiskBox',
  'WatchItem',
  'FactBlock',
  'InferenceBlock',
  'HypothesisBlock',
  'LimitationBlock',
  'ResearchFigure',
  'FigureCaption',
] as const;

export type AllowedComponent = (typeof ALLOWED_COMPONENTS)[number];

/** A node of the markdown or HTML syntax tree, reduced to the parts this file reads. */
interface TreeNode {
  type: string;
  children?: TreeNode[];
  position?: { start?: { line?: number } };
  /** Component or element name on MDX nodes. */
  name?: string | null;
  attributes?: unknown[];
  /** Address on links, images and link definitions. */
  url?: string;
  /** Element name and attributes on HTML tree nodes. */
  tagName?: string;
  properties?: Record<string, unknown>;
}

interface CheckOptions {
  /** Path shown in error messages. */
  file: string;
  /** Number of lines above the text, so a reported line matches the file. */
  lineOffset?: number;
}

const FIGURE_ADDRESS = /^\/research\/figures\/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:svg|png|webp|jpe?g)$/;

/** True for http, https and mailto addresses, for site paths such as /research, and for #section links. */
export function isSafeLink(address: string): boolean {
  if (/^https?:\/\/[^\s/]/i.test(address)) return true;
  if (/^mailto:[^\s]+@[^\s]+$/i.test(address)) return true;
  if (/^\/(?![/\\])/.test(address)) return true;
  return /^#[\w-]+$/.test(address);
}

function walk(node: TreeNode, visit: (node: TreeNode) => void): void {
  visit(node);
  for (const child of node.children ?? []) walk(child, visit);
}

/** Markdown tree check: the rules listed at the top of this file. */
function remarkSafeArticle({ file, lineOffset = 0 }: CheckOptions) {
  const allowed = new Set<string>(ALLOWED_COMPONENTS);

  const stop = (node: TreeNode, problem: string): never => {
    const line = node.position?.start?.line;
    const where = line ? ` (line ${line + lineOffset})` : '';
    throw new Error(`Unsafe research article ${file}${where}: ${problem}`);
  };

  return (tree: TreeNode) =>
    walk(tree, (node) => {
      switch (node.type) {
        case 'mdxjsEsm':
          return stop(node, 'import and export lines are not allowed.');
        case 'mdxFlowExpression':
        case 'mdxTextExpression':
          return stop(node, 'JavaScript in braces { } is not allowed.');
        case 'html':
          return stop(node, 'raw HTML is not allowed.');
        case 'mdxJsxFlowElement':
        case 'mdxJsxTextElement': {
          const name = node.name ?? '';
          if (!allowed.has(name)) {
            const kind = /^[A-Z]/.test(name) ? 'unknown component' : 'raw HTML element';
            return stop(node, `${kind} <${name}> is not allowed.`);
          }
          if (node.attributes?.length) return stop(node, `<${name}> must be written with no attributes.`);
          return;
        }
        case 'link':
        case 'definition': {
          const address = node.url ?? '';
          if (!isSafeLink(address)) {
            return stop(node, `link address "${address}" is not allowed. Use http, https, mailto or a site path.`);
          }
          return;
        }
        case 'image': {
          const address = node.url ?? '';
          if (!FIGURE_ADDRESS.test(address)) {
            return stop(node, `image "${address}" is not allowed. Images must be files under /research/figures/.`);
          }
          if (!fs.existsSync(path.join(process.cwd(), 'public', address))) {
            return stop(node, `image "${address}" does not exist in public/research/figures.`);
          }
          return;
        }
        default:
          return;
      }
    });
}

/** HTML tree step: gives each h2 and h3 the id the contents list links to. */
function rehypeHeadingIds({ file, headings }: { file: string; headings: ResearchHeading[] }) {
  return (tree: TreeNode) => {
    let index = 0;
    walk(tree, (node) => {
      if (node.type !== 'element' || (node.tagName !== 'h2' && node.tagName !== 'h3')) return;
      const heading = headings[index];
      index += 1;
      if (heading) node.properties = { ...node.properties, id: heading.id };
    });
    if (index !== headings.length) {
      throw new Error(
        `Research article ${file}: the contents list expects ${headings.length} headings but the text has ${index}.`,
      );
    }
  };
}

export interface SafeMdxInput extends CheckOptions {
  /** The text to compile, without front matter. */
  source: string;
  /** "mdx" for articles, "md" for plain markdown such as the methodology page. */
  format: 'mdx' | 'md';
  headings: ResearchHeading[];
}

/** Checks and compiles one text. Returns a React component that takes a `components` map. */
export async function compileSafeMdx({ file, lineOffset, source, format, headings }: SafeMdxInput) {
  try {
    const compiled = await evaluate(source, {
      ...runtime,
      format,
      development: false,
      remarkPlugins: [remarkGfm, [remarkSafeArticle, { file, lineOffset }]],
      rehypePlugins: [[rehypeHeadingIds, { file, headings }]],
    });
    return compiled.default;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes(file)) throw error;
    throw new Error(`Research article ${file} could not be compiled: ${message}`);
  }
}
