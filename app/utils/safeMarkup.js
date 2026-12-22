'use client';

import { createElement } from 'react';

const BLOCKED_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'foreignobject',
  'link',
  'meta',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'base',
  'image',
  'use',
  'animate',
  'animatemotion',
  'animatetransform',
  'set',
]);

const ALLOWED_HTML_TAGS = new Set([
  'div',
  'span',
  'p',
  'br',
  'hr',
  'pre',
  'code',
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'sub',
  'sup',
  'small',
  'mark',
  'blockquote',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'h1',
  'h2',
  'h3',
  'h4',
  'details',
  'summary',
  'a',
  'img',
]);

const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'text',
  'tspan',
  'defs',
  'marker',
  'lineargradient',
  'radialgradient',
  'stop',
  'clippath',
  'title',
  'desc',
]);

const ALLOWED_HTML_ATTRS = new Set([
  'class',
  'title',
  'alt',
  'colspan',
  'rowspan',
  'open',
  'href',
  'src',
  'width',
  'height',
  'align',
  'style',
]);

const ALLOWED_SVG_ATTRS = new Set([
  'xmlns',
  'viewbox',
  'width',
  'height',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'dx',
  'dy',
  'd',
  'points',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'stroke-dashoffset',
  'opacity',
  'transform',
  'text-anchor',
  'dominant-baseline',
  'alignment-baseline',
  'font-size',
  'font-family',
  'font-weight',
  'font-style',
  'letter-spacing',
  'id',
  'class',
  'marker-end',
  'marker-start',
  'marker-mid',
  'markerwidth',
  'markerheight',
  'refx',
  'refy',
  'orient',
  'markerunits',
  'offset',
  'stop-color',
  'stop-opacity',
  'gradientunits',
  'gradienttransform',
  'preserveaspectratio',
  'clip-path',
  'style',
]);

const SVG_ATTR_MAP = {
  viewbox: 'viewBox',
  preserveaspectratio: 'preserveAspectRatio',
  'fill-opacity': 'fillOpacity',
  'fill-rule': 'fillRule',
  'stroke-width': 'strokeWidth',
  'stroke-opacity': 'strokeOpacity',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'stroke-dasharray': 'strokeDasharray',
  'stroke-dashoffset': 'strokeDashoffset',
  'text-anchor': 'textAnchor',
  'dominant-baseline': 'dominantBaseline',
  'alignment-baseline': 'alignmentBaseline',
  'font-size': 'fontSize',
  'font-family': 'fontFamily',
  'font-weight': 'fontWeight',
  'font-style': 'fontStyle',
  'letter-spacing': 'letterSpacing',
  'marker-end': 'markerEnd',
  'marker-start': 'markerStart',
  'marker-mid': 'markerMid',
  markerwidth: 'markerWidth',
  markerheight: 'markerHeight',
  refx: 'refX',
  refy: 'refY',
  markerunits: 'markerUnits',
  'stop-color': 'stopColor',
  'stop-opacity': 'stopOpacity',
  gradientunits: 'gradientUnits',
  gradienttransform: 'gradientTransform',
  'clip-path': 'clipPath',
  class: 'className',
};

const HTML_ATTR_MAP = {
  class: 'className',
  colspan: 'colSpan',
  rowspan: 'rowSpan',
};

const SVG_TAG_MAP = {
  lineargradient: 'linearGradient',
  radialgradient: 'radialGradient',
  clippath: 'clipPath',
};

const ALLOWED_STYLE_PROPS = new Set([
  'color',
  'background',
  'background-color',
  'border',
  'border-color',
  'border-width',
  'border-style',
  'border-radius',
  'margin',
  'margin-top',
  'margin-bottom',
  'margin-left',
  'margin-right',
  'padding',
  'padding-top',
  'padding-bottom',
  'padding-left',
  'padding-right',
  'font-size',
  'font-weight',
  'font-style',
  'font-family',
  'text-align',
  'text-decoration',
  'line-height',
  'opacity',
  'display',
  'gap',
  'flex-direction',
  'align-items',
  'justify-content',
  'width',
  'max-width',
  'height',
  'max-height',
  'vertical-align',
  'white-space',
  'fill',
  'stroke',
  'stroke-width',
]);

function isSafeUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('#')) return true;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeSvgValue(val) {
  if (typeof val !== 'string') return false;
  if (/javascript:|data:|vbscript:|expression\s*\(/i.test(val)) return false;
  if (/url\s*\(/i.test(val)) {
    // Allow internal fragment references like url(#arrow) only
    return /^\s*url\(\s*#[a-zA-Z0-9_-]+\s*\)\s*$/.test(val);
  }
  return true;
}

function parseInlineStyle(styleStr) {
  if (!styleStr || typeof styleStr !== 'string') return undefined;
  const styleObj = {};
  const declarations = styleStr.split(';');
  for (const decl of declarations) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) continue;
    const rawProp = decl.slice(0, colonIdx).trim().toLowerCase();
    const rawVal = decl.slice(colonIdx + 1).trim();
    if (!ALLOWED_STYLE_PROPS.has(rawProp)) continue;
    if (/url\s*\(|expression\s*\(|javascript:|data:/i.test(rawVal)) continue;
    const camelProp = rawProp.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
    styleObj[camelProp] = rawVal;
  }
  return Object.keys(styleObj).length > 0 ? styleObj : undefined;
}

function convertNode(node, keyPrefix, inSvg) {
  if (!node) return null;

  // Text node
  if (node.nodeType === 3) {
    return node.textContent;
  }

  // Element node only
  if (node.nodeType !== 1) {
    return null;
  }

  const rawTag = node.tagName.toLowerCase();
  if (BLOCKED_TAGS.has(rawTag)) return null;

  const isSvgNode = inSvg || rawTag === 'svg';
  const allowedTags = isSvgNode ? ALLOWED_SVG_TAGS : ALLOWED_HTML_TAGS;
  if (!allowedTags.has(rawTag)) {
    // Unwrap unknown non-blocked containers by rendering safe children
    const unwrapped = [];
    for (let i = 0; i < node.childNodes.length; i++) {
      const child = convertNode(node.childNodes[i], `${keyPrefix}-${i}`, isSvgNode);
      if (child !== null && child !== '') unwrapped.push(child);
    }
    return unwrapped.length > 0 ? unwrapped : null;
  }

  const props = { key: keyPrefix };
  const allowedAttrs = isSvgNode ? ALLOWED_SVG_ATTRS : ALLOWED_HTML_ATTRS;
  const attrMap = isSvgNode ? SVG_ATTR_MAP : HTML_ATTR_MAP;

  for (let i = 0; i < node.attributes.length; i++) {
    const attr = node.attributes[i];
    const lowerName = attr.name.toLowerCase();
    const value = attr.value;

    if (lowerName.startsWith('on')) continue;
    if (!allowedAttrs.has(lowerName)) continue;

    if (lowerName === 'style') {
      const parsedStyle = parseInlineStyle(value);
      if (parsedStyle) props.style = parsedStyle;
      continue;
    }

    if (lowerName === 'href' || lowerName === 'src') {
      if (!isSafeUrl(value)) continue;
      props[lowerName] = value.trim();
      if (rawTag === 'a' && lowerName === 'href' && !value.trim().startsWith('#')) {
        props.target = '_blank';
        props.rel = 'noopener noreferrer';
      }
      continue;
    }

    if (isSvgNode && !isSafeSvgValue(value)) continue;

    const reactAttr = attrMap[lowerName] || lowerName;
    if (lowerName === 'open') {
      props[reactAttr] = value === '' || value === 'true' || value === 'open';
    } else {
      props[reactAttr] = value;
    }
  }

  if (rawTag === 'svg' && !props.className) {
    props.className = 'my-1.5 max-w-full h-auto block';
  }

  if (rawTag === 'a') {
    props.onClick = e => e.stopPropagation();
  }

  const children = [];
  for (let i = 0; i < node.childNodes.length; i++) {
    const child = convertNode(node.childNodes[i], `${keyPrefix}-${i}`, isSvgNode);
    if (child !== null && child !== '') children.push(child);
  }

  const finalTag = isSvgNode ? SVG_TAG_MAP[rawTag] || rawTag : rawTag;
  const voidTags = new Set(['br', 'hr', 'img']);
  if (voidTags.has(finalTag)) {
    return createElement(finalTag, props);
  }

  return createElement(finalTag, props, ...children);
}

/**
 * Parses raw HTML or SVG markup into safe React elements using DOMParser.
 * Zero dangerouslySetInnerHTML; strictly strips scripts, handlers, foreignObject, and unsafe URLs.
 */
export function renderSafeMarkup(markup, keyPrefix = 'sm') {
  if (!markup || typeof markup !== 'string') return null;
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return null;
  }

  try {
    const trimmed = markup.trim();
    const isSvgDoc = /^<svg[\s>]/i.test(trimmed);
    const parser = new DOMParser();
    const doc = isSvgDoc
      ? parser.parseFromString(trimmed, 'image/svg+xml')
      : parser.parseFromString(trimmed, 'text/html');

    if (isSvgDoc) {
      const parserError = doc.querySelector('parsererror');
      if (parserError) return null;
      return convertNode(doc.documentElement, keyPrefix, true);
    }

    const nodes = [];
    for (let i = 0; i < doc.body.childNodes.length; i++) {
      const el = convertNode(doc.body.childNodes[i], `${keyPrefix}-${i}`, false);
      if (el !== null && el !== '') nodes.push(el);
    }
    return nodes;
  } catch {
    return null;
  }
}

export function looksLikeMarkupBlock(text) {
  if (!text || typeof text !== 'string') return false;
  const trimmed = text.trim();
  return /^<(?:svg|div|table|details|blockquote|pre|ul|ol|p|h[1-4]|section|hr)\b/i.test(trimmed);
}
