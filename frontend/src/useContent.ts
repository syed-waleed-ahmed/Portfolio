import { createContext, useContext } from "react";
import { en, type Content } from "@/content/en.ts";

// What the page says, in its language. Page.tsx provides it.
export const ContentContext = createContext<Content>(en);
export const useContent = () => useContext(ContentContext);
