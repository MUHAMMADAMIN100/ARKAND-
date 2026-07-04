import { RouterProvider } from "react-router-dom";
import { useBootstrap } from "@/entities/session";
import { router } from "./router";

export function App() {
  useBootstrap();
  return <RouterProvider router={router} />;
}
