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
      gsap.fromTo(nodesRef.current, 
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
         scale: checked ? 1.1 : 0.9,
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
                  relative flex-shrink-0 w-40 p-4 rounded-xl border border-border 
                  transition-colors duration-300
                  ${step.enabled ? 'bg-primary/10 border-primary' : 'bg-muted opacity-60'}
                `}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex justify-between items-center">
                    <Label className="font-semibold cursor-pointer">{step.label}</Label>
                    <Switch 
                      checked={step.enabled} 
                      onCheckedChange={(c) => handleToggle(step.id, c)} 
                    />
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {step.enabled ? 'Active' : 'Skipped'}
                  </div>
                </div>
              </div>

              {index < steps.length - 1 && (
                <ArrowRight className="text-muted-foreground flex-shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
