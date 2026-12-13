import type { Component } from 'svelte'
import strings from './share/strings'
import Empty from './lib/Empty.svelte'
import Home from './lib/Home.svelte'
import Settings from './lib/Settings.svelte'

export interface Route {
  name: string
  path: string
  view: Component<any>
  args: Record<string, unknown>
}

/**
 * Validates that a route's `args` satisfy the props its `view` requires.
 * The assert keeps `Route` broad for the dynamic `<main.view {...main.args}>`
 * rendering in App.svelte, where the concrete route is not statically known.
 */
function route<Args extends Record<string, unknown>>(definition: {
  name: string
  path: string
  view: Component<Args>
  args: Args
}): Route {
  return definition
}

export const routes = {
  home: route({
    name: '',
    path: strings.paths.home,
    view: Home,
    args: {},
  }),
  settings: route({
    name: strings.settings,
    path: strings.paths.settings,
    view: Settings,
    args: {},
  }),
  notFound: route({
    name: strings.notFound,
    path: strings.paths.notFound,
    view: Empty,
    args: { message: strings.pageNotFound },
  }),
}
