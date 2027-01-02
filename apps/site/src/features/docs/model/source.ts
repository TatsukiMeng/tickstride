import { defineDocs } from "fumadocs-mdx/macro";
const docs = defineDocs({ dir: "content/docs" });
export const source = docs.client();
