import { mount, unmount, type Component, type MountOptions } from 'svelte'

// Mounts a component into a fresh body child and returns the host plus a single
// teardown, so component tests do not each repeat the create/append/unmount
// recipe. Pass an existing target when a test mounts a second component into
// the same host.
export function mountFixture<
  Props extends Record<string, any>,
  Exports extends Record<string, any>,
>(component: Component<Props, Exports, any>, props?: Props, target?: HTMLDivElement) {
  const host = target ?? document.createElement('div')
  if (!host.isConnected) document.body.append(host)

  const instance = mount(component, { target: host, props } as MountOptions<Props>)
  return {
    target: host,
    cleanup() {
      unmount(instance)
      host.remove()
    },
  }
}
