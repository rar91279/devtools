/** A path as the panel, the Timeline and the agents show it: with one slash in front, "/" for the home route */
export const rootedPath = (path: string): string => `/${path.replace(/^\/+/, '')}`;
