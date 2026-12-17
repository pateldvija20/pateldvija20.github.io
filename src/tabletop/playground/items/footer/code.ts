/** The Footer's React code: the source of Component.tsx itself, loaded on the first click of the Code row. */
export const footerCode = (): Promise<string> => import("./Component.tsx?raw").then((m) => m.default as string);
