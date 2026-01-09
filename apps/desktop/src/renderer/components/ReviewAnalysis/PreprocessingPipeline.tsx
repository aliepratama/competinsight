import React, { useEffect, useRef } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { ArrowRight } from 'lucide-react';
import gsap from 'gsap';

interface Step {
  id: string;
  label: string;
  enabled: boolean;
}

interface Props {
  steps: Step[];
  onToggle: (id: string, enabled: boolean) => void;
}

export const PreprocessingPipeline: React.FC<Props> = ({ steps, onToggle }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const nodesRef = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    // Initial animation
    if (containerRef.current) {
      gsap.fromTo(nodesRef.current.filter(Boolean), 
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, stagger: 0.1, duration: 0.5, ease: 'back.out(1.7)' }
      );
    }
  }, []);

  const handleToggle = (id: string, checked: boolean) => {
    onToggle(id, checked);
    const index = steps.findIndex(s => s.id === id);
    if (nodesRef.current[index]) {
       // Animate the node when toggled
       gsap.to(nodesRef.current[index], {
         scale: checked ? 1.05 : 0.95,
         duration: 0.2,
         yoyo: true,
         repeat: 1
       });
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Preprocessing Pipeline</CardTitle>
      </CardHeader>
      <CardContent>
        <div ref={containerRef} className="flex items-center gap-4 overflow-x-auto p-4 custom-scrollbar">
          {steps.map((step, index) => (
            <React.Fragment key={step.id}>
              <div 
                ref={el => nodesRef.current[index] = el}
                className={`
                  relative flex-shrink-0 w-48 p-4 rounded-xl border transition-all duration-300
                  ${step.enabled 
                    ? 'bg-primary/10 border-primary shadow-sm' 
                    : 'bg-muted/50 border-border opacity-60 grayscale'}
                `}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex justify-between items-center">
                    <Label className="font-semibold cursor-pointer text-sm">{step.label}</Label>
                    <Switch 
                      checked={step.enabled} 
                      onCheckedChange={(c: boolean) => handleToggle(step.id, c)} 
                    />
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <span className={`w-2 h-2 rounded-full ${step.enabled ? 'bg-green-500' : 'bg-gray-400'}`} />
                    {step.enabled ? 'Active' : 'Skipped'}
                  </div>
                </div>
              </div>

              {index < steps.length - 1 && (
                <ArrowRight className={`w-5 h-5 flex-shrink-0 transition-opacity ${steps[index].enabled ? 'text-primary' : 'text-muted-foreground/30'}`} />
              )}
            </React.Fragment>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
