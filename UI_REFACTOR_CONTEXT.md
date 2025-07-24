# CognizEDA UI Refactor: Master Context (v4 - Definitive)

This document provides all necessary context for an AI coding assistant to refactor the CognizEDA frontend to a new UI/UX design. The model should assume this is the complete source of truth for its tasks.

## 1. High-Level Goal

The primary objective is to **refactor the existing React frontend to match the new dark-themed UI/UX designs** located in the `/UIUX` folder. All existing functionality—including state management with Zustand, API calls, props, and event handling logic—must be **preserved perfectly**.

## 2. Phased Implementation Plan

The refactoring must be executed in the following phases. Do not skip or combine steps.

-   **Phase 1: Project Setup**
    1.  Update `frontend/tailwind.config.js` with the new theme configuration provided below.
    2.  Update `frontend/src/index.css` to apply the global `bg-background` and `text-text-primary` styles to the `body`.
    3.  Remove the import for the obsolete `button-fixes.css` from `frontend/src/main.tsx`.

-   **Phase 2: Global Layout Implementation**
    1.  Create a new directory: `frontend/src/components/layout/`.
    2.  Create a new `Layout.tsx` component in the new directory. This will contain the main flexbox structure, including placeholders for a `Header` and `Sidebar`.
    3.  Create new `Header.tsx` and `Sidebar.tsx` components inside the `layout` directory, based on the UI/UX designs.
    4.  Refactor `App.tsx` to use the new `Layout` component, rendering its content as a child of the layout.

-   **Phase 3: Component Refactoring (In Order)**
    1.  `ProjectDashboard.tsx`
    2.  All modals from `frontend/src/components/modals/`.
    3.  `ProjectNavigationPanel.tsx` and `PropertiesPanel.tsx`.
    4.  `SchematicEditor.tsx` (This will involve adding the new visual-only `AIAssistantPanel.tsx`).
    5.  `SymbolEditor.tsx`

## 3. Frontend Project Structure (`frontend/src`)

```
.
├── App.css
├── App.tsx
├── index.css
├── main.tsx
├── vite-env.d.ts
├── api
│   ├── index.ts
│   └── services.ts
├── assets
│   └── react.svg
├── components
│   ├── ProjectDashboard.tsx
│   ├── SchematicEditor.tsx
│   ├── SymbolEditor.tsx
│   ├── canvas
│   │   └── Canvas.tsx
│   ├── modals
│   │   └── ComponentLibraryModal.tsx
│   └── panels
│       ├── ProjectNavigationPanel.tsx
│       └── PropertiesPanel.tsx
├── hooks
│   └── useAutosave.ts
├── stores
│   └── canvasStore.ts
├── styles
│   └── button-fixes.css
├── types
│   ├── api.ts
│   └── canvas.ts
└── utils
    ├── buttonFixes.ts
    └── grid.ts
```

## 4. Implementation Details & Conventions

-   **Iconography:** The project uses the **`lucide-react`** library. All icons in the new UI must be implemented using components from this library.
-   **File Locations:**
    -   New layout components go in `frontend/src/components/layout/`.
    -   The new `AIAssistantPanel.tsx` goes in `frontend/src/components/panels/`.
-   **Tailwind Configuration:** The `theme.extend.colors` object in `tailwind.config.js` should be replaced with:
    ```javascript
    colors: {
      'background': '#0A0A0A',
      'panel': '#111111',
      'border-primary': '#222',
      'border-secondary': '#333',
      'primary': '#2563EB',
      'text-primary': '#E5E5E5',
      'text-secondary': '#999',
      'text-tertiary': '#666',
    }
    ```

## 5. Critical Components & Contracts

-   **`App.tsx`**
    -   **Purpose:** The application's root component. It handles routing between the `ProjectDashboard`, `SchematicEditor`, and `SymbolEditor`. Will be refactored to use `Layout.tsx`.
-   **`stores/canvasStore.ts`**
    -   **Purpose:** **CRITICAL ZUSTAND STORE.** The single source of truth for all canvas state. Its functions (`addObject`, `setMode`, etc.) are essential and must be called correctly. **DO NOT MODIFY.**
-   **`api/services.ts`**
    -   **Purpose:** **CRITICAL API LOGIC.** Exports singleton instances for all backend communication. **DO NOT MODIFY.**
-   **`ProjectDashboard.tsx`**
    -   **Purpose:** The initial view where users create or open projects.
    -   **Prop Contract:**
        ```tsx
        interface ProjectDashboardProps {
          onProjectOpen: (project: ProjectResponse) => void;
        }
        ```
-   **`SchematicEditor.tsx`**
    -   **Purpose:** The main editor interface. Integrates all panels, toolbars, and the canvas.
    -   **Prop Contract:**
        ```tsx
        interface SchematicEditorProps {
          project?: ProjectResponse;
          onBackToDashboard?: () => void;
          onSwitchToSymbolEditor?: () => void;
        }
        ```
-   **`SymbolEditor.tsx`**
    -   **Purpose:** The editor interface for creating component symbols.
    -   **Prop Contract:**
        ```tsx
        interface SymbolEditorProps {
          project?: ProjectResponse;
          component?: ComponentResponse;
          onBackToDashboard?: () => void;
          onSwitchToSchematicEditor?: () => void;
        }
        ```

## 6. AI Assistant Integration

-   **Visual Only:** A new `AIAssistantPanel.tsx` component will be created.
-   **Location:** It will be placed inside the `SchematicEditor` and `SymbolEditor` components.
-   **Functionality:** For the initial refactor, this panel should be **visible but not functional**. All interactive elements should be disabled. Pass the necessary props to it (e.g., `project`, `selectedObjectIds`) to prepare for future implementation.

## 7. The "Golden Rules" (Constraints) for Refactoring

- **Rule 1: PRESERVE LOGIC.** Do NOT modify the internal logic of any function or event handler.
- **Rule 2: PRESERVE STATE AND PROPS.** Do NOT change any `useState` variables, component props, or the structure of the Zustand store (`useCanvasStore`).
- **Rule 3: USE THE NEW THEME.** Replace all old CSS classes with the new semantic Tailwind theme classes.
- **Rule 4: TRANSLATE HTML TO JSX.** Convert the static HTML from `/UIUX` into functional React JSX.
- **Rule 5: ONE FILE AT A TIME.** Each refactoring task will focus on a single component file.
- **Rule 6: USE LUCIDE ICONS.** Use the `lucide-react` library for all icons. 