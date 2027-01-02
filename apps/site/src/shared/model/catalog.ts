import options from "@content/targets.json";
import pages from "@data/articles.json";
import listings from "@data/directory.json";
import type { Listing } from "@results/catalog";
import type { Article, Target } from "./content";
export const targets: Target[] = options;
export const articles: Article[] = pages;
export const directory = listings as Listing[];
