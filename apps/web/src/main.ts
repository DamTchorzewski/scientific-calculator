import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
import { mount } from "svelte";
import App from "./App.svelte";
import { updates } from "./app/updates.svelte";

const target = document.getElementById("app");
if (!target) throw new Error("#app is missing from index.html");

updates.register();

export default mount(App, { target });
