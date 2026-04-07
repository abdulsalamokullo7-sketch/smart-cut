/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare module "*.jsx" {
  const Component: any;
  export default Component;
  export const FurniturePreview: any;
}
