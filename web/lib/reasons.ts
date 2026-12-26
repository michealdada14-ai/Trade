import "server-only";
import { cache } from "react";
import { NO_REASONS, Reasons } from "./engine/reasons";
import { storedFile } from "./store";

const file = storedFile("reasons.json", (text) => (text === null ? NO_REASONS : Reasons.parse(JSON.parse(text))));
export const readReasons = cache(file.read);
export const changeReasons = file.change;
