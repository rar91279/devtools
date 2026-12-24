import type { SidebarDebugHost } from '../sidebar/sidebar-debug-host';
import { isHookCallError, type ComponentNode } from '../shared/types';

const holds = (nodes: ComponentNode[], id: string): boolean => nodes.some((node) => node.componentId === id || holds(node.children, id));

/** Whether the component has left the page; false when the tree cannot be read */
export async function componentGone(host: Pick<SidebarDebugHost, 'getComponentTreeV2'>, id: string): Promise<boolean> {
  const tree = await host.getComponentTreeV2();
  return !!tree && !isHookCallError(tree) && !holds(tree.apps, id);
}
