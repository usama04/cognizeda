import { useCanvasStore } from "@/stores/canvasStore";
import { PropertiesPanel } from "./panels/PropertiesPanel";

export const FloatingPropertiesPanel = () => {
  const { selectedObjects, objects, updateObject, deleteObject, duplicateObject } = useCanvasStore();

  if (selectedObjects.length !== 1) {
    return null;
  }

  const selectedObject = objects.find(o => o.id === selectedObjects[0]);
  if (!selectedObject) {
    return null;
  }

  return (
    <div className="absolute top-16 right-4 z-10 w-80">
      <PropertiesPanel
        selectedObject={selectedObject}
        onPropertyChange={(prop, value) => updateObject(selectedObject.id, { [prop]: value })}
        onDeleteObject={() => deleteObject(selectedObject.id)}
        onDuplicateObject={() => duplicateObject(selectedObject.id)}
      />
    </div>
  );
}; 