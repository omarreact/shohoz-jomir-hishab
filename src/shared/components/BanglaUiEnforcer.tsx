"use client";

import { useEffect } from "react";
import { translateUiText } from "@/src/shared/i18n/bangla";
import { runAfterHydration } from "@/src/shared/lib/afterHydration";

const TRANSLATABLE_ATTRIBUTES = ["placeholder", "title", "aria-label", "aria-valuetext"] as const;
const SKIP_SELECTOR = [
  "script",
  "style",
  // Next 16 streams <title>/<meta> into <body>; React owns and hoists them, so
  // rewriting their text causes hydration mismatches.
  "title",
  "meta",
  "noscript",
  "template",
  // Next streams resolved Suspense HTML into hidden holders before React
  // hydrates it; leave that markup alone until it is moved into place.
  "[hidden]",
  "code",
  "pre",
  "kbd",
  "samp",
  "textarea",
  "[contenteditable='true']",
  "[data-bangla-ignore='true']",
  "[translate='no']",
].join(",");

function shouldSkipNode(node: Node): boolean {
  const element = node.nodeType === Node.ELEMENT_NODE
    ? (node as Element)
    : node.parentElement;
  return Boolean(element?.closest(SKIP_SELECTOR));
}

// React tags every host element it has hydrated (or rendered) with an
// internal `__reactFiber$…` key. Server HTML inside a Suspense boundary that
// has not hydrated yet carries no such key; editing it makes React throw #418.
// Only server HTML present when the enforcer starts can still be awaiting
// hydration (the stream has finished by then). Nodes added later are either
// React-created (already owned) or come from non-React widgets such as map
// popups, which must be localised immediately.
let deferUntilHydrated: ((node: Node) => void) | null = null;
let forceLocalize = false;
let initialPass = false;

function hasReactKeys(node: Node): boolean {
  for (const key in node) {
    if (key.startsWith("__reactFiber$") || key.startsWith("__reactProps$")) return true;
  }
  return false;
}

function isOwnedByReact(element: Element | null): boolean {
  if (!element) return true;
  return hasReactKeys(element);
}

/**
 * A server-rendered text node is safe to edit only after React has hydrated
 * *that* node. React tags hydrated text instances directly; a lone text child
 * is compared as part of its parent element, which is tagged afterwards. A
 * tagged parent alone is not enough: siblings inside a still-dehydrated
 * Suspense boundary share that parent (this raced and caused React #418).
 */
function isTextHydrated(node: Text): boolean {
  if (hasReactKeys(node)) return true;
  const parent = node.parentElement;
  if (!parent) return true;
  return parent.childNodes.length === 1 && hasReactKeys(parent);
}

function localizeTextNode(node: Text): void {
  if (shouldSkipNode(node)) return;
  if (initialPass && !forceLocalize && !isTextHydrated(node)) {
    deferUntilHydrated?.(node);
    return;
  }
  const current = node.nodeValue;
  if (!current?.trim()) return;
  const localized = translateUiText(current);
  if (localized !== current) node.nodeValue = localized;
}

function localizeAttributes(element: Element): void {
  if (element.matches(SKIP_SELECTOR) || element.closest("[data-bangla-ignore='true'], [translate='no']")) {
    return;
  }
  if (initialPass && !forceLocalize && !isOwnedByReact(element)) {
    deferUntilHydrated?.(element);
    return;
  }

  for (const attribute of TRANSLATABLE_ATTRIBUTES) {
    const current = element.getAttribute(attribute);
    if (!current) continue;
    const localized = translateUiText(current);
    if (localized !== current) element.setAttribute(attribute, localized);
  }
}

function localizeTree(root: Node): void {
  if (shouldSkipNode(root)) return;

  if (root.nodeType === Node.TEXT_NODE) {
    localizeTextNode(root as Text);
    return;
  }

  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const element = root as Element;
  localizeAttributes(element);

  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let current = walker.nextNode();
  while (current) {
    localizeTextNode(current as Text);
    current = walker.nextNode();
  }

  element.querySelectorAll(TRANSLATABLE_ATTRIBUTES.map((attribute) => `[${attribute}]`).join(","))
    .forEach(localizeAttributes);
}

export default function BanglaUiEnforcer() {
  useEffect(() => {
    const body = document.body;
    let observer: MutationObserver | null = null;
    // Streamed Suspense content is inserted into the DOM before React hydrates
    // it. Localising it synchronously from the observer races hydration
    // (#418), so added nodes are batched and handled on the next idle period.
    const pending = new Set<Node>();
    let pendingHandle: number | null = null;
    const flushPending = () => {
      pendingHandle = null;
      pending.forEach((node) => { if (node.isConnected) localizeTree(node); });
      pending.clear();
    };
    // Nodes not yet hydrated are retried; after ~10s anything still unowned is
    // not React's (e.g. map library widgets) and is localised directly.
    const deferred = new Map<Node, number>();
    let deferredTimer: number | null = null;
    const MAX_DEFER_TRIES = 20;
    const flushDeferred = () => {
      deferredTimer = null;
      const batch = [...deferred.entries()];
      deferred.clear();
      for (const [node, tries] of batch) {
        if (!node.isConnected) continue;
        const isText = node.nodeType === Node.TEXT_NODE;
        const ready = isText ? isTextHydrated(node as Text) : isOwnedByReact(node as Element);
        if (ready || tries >= MAX_DEFER_TRIES) {
          forceLocalize = true;
          try {
            // Only the deferred node itself: an element was deferred for its
            // attributes; its text children are deferred individually.
            if (isText) localizeTextNode(node as Text);
            else localizeAttributes(node as Element);
          } finally { forceLocalize = false; }
        } else {
          deferred.set(node, tries + 1);
        }
      }
      if (deferred.size) deferredTimer = window.setTimeout(flushDeferred, 500);
    };
    deferUntilHydrated = (node: Node) => {
      if (!deferred.has(node)) deferred.set(node, 0);
      if (deferredTimer === null) deferredTimer = window.setTimeout(flushDeferred, 500);
    };
    const schedulePending = () => {
      if (pendingHandle !== null) return;
      pendingHandle = typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(flushPending, { timeout: 1000 })
        : window.setTimeout(flushPending, 300);
    };

    // Editing server-rendered text before every Suspense boundary has hydrated
    // makes React throw hydration error #418, so start only after load + idle.
    const cancel = runAfterHydration(window as unknown as Parameters<typeof runAfterHydration>[0], () => {
      initialPass = true;
      try { localizeTree(body); } finally { initialPass = false; }

      observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          if (mutation.type === "characterData") {
            localizeTree(mutation.target);
            continue;
          }

          if (mutation.type === "attributes") {
            const target = mutation.target;
            if (target instanceof Element) localizeAttributes(target);
            continue;
          }

          mutation.addedNodes.forEach((node) => pending.add(node));
        }
        if (pending.size) schedulePending();
      });

      observer.observe(body, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: [...TRANSLATABLE_ATTRIBUTES],
      });
    });

    return () => {
      cancel();
      deferUntilHydrated = null;
      if (deferredTimer !== null) window.clearTimeout(deferredTimer);
      deferred.clear();
      observer?.disconnect();
      if (pendingHandle !== null) {
        if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(pendingHandle);
        else window.clearTimeout(pendingHandle);
      }
      pending.clear();
    };
  }, []);

  return null;
}
