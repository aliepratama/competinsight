import React from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { GripVertical } from 'lucide-react';
import { 
  DndContext, 
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface Step {
  id: string;
  label: string;
  enabled: boolean;
}

interface Props {
  steps: Step[];
  onToggle: (id: string, enabled: boolean) => void;
  onReorder?: (newSteps: Step[]) => void;
}

export const PreprocessingPipeline: React.FC<Props> = ({ steps, onToggle, onReorder }) => {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (onReorder && over && active.id !== over.id) {
      const oldIndex = steps.findIndex((step) => step.id === active.id);
      const newIndex = steps.findIndex((step) => step.id === over.id);
      
      onReorder(arrayMove(steps, oldIndex, newIndex));
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Preprocessing Pipeline</CardTitle>
        <CardDescription>Drag to reorder steps, toggle to enable/disable.</CardDescription>
      </CardHeader>
      <CardContent>
         <DndContext 
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
         >
            <SortableContext 
               items={steps.map(s => s.id)}
               strategy={verticalListSortingStrategy}
            >
               <div className="space-y-2">
                  {steps.map((step) => (
                     <SortableItem key={step.id} step={step} onToggle={onToggle} />
                  ))}
               </div>
            </SortableContext>
         </DndContext>
      </CardContent>
    </Card>
  );
};

interface SortableItemProps {
   step: Step;
   onToggle: (id: string, enabled: boolean) => void;
}

function SortableItem({ step, onToggle }: SortableItemProps) {
   const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging
   } = useSortable({ id: step.id });

   const style = {
      transform: CSS.Transform.toString(transform),
      transition,
      zIndex: isDragging ? 10 : 1,
      opacity: isDragging ? 0.8 : 1,
   };

   return (
      <div 
         ref={setNodeRef} 
         style={style}
         className={`
            flex items-center justify-between p-3 rounded-lg border bg-card
            ${step.enabled ? 'border-primary/20' : 'border-border opacity-75'}
            ${isDragging ? 'shadow-lg ring-2 ring-primary/20' : 'hover:border-primary/50'}
         `}
      >
         <div className="flex items-center gap-3">
            <button 
               {...attributes} 
               {...listeners}
               className="cursor-move p-1 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition-colors touch-none"
            >
               <GripVertical className="w-5 h-5" />
            </button>
            <div className="flex flex-col">
               <Label className={`font-medium cursor-pointer ${!step.enabled && 'text-muted-foreground line-through decoration-muted-foreground/50'}`}>
                  {step.label}
               </Label>
               {step.enabled && <span className="text-xs text-muted-foreground">Active</span>}
            </div>
         </div>
         
         <Switch 
            checked={step.enabled} 
            onCheckedChange={(c) => onToggle(step.id, c)} 
         />
      </div>
   );
}
