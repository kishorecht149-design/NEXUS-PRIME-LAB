import { ComponentModel, Vector2 } from '@nexus/electronics-types';
import { WiringEngine } from '@nexus/electronics-wiring';
import React, { useEffect, useRef, useState } from 'react';

interface SchematicCanvasProps {
  wiringEngine: WiringEngine;
  onComponentSelect?: (componentId: string) => void;
}

export const SchematicCanvas: React.FC<SchematicCanvasProps> = ({
  wiringEngine,
  onComponentSelect,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [selectedComponent, setSelectedComponent] = useState<string | null>(null);
  const [components, setComponents] = useState<ComponentModel[]>([]);

  useEffect(() => {
    setComponents(wiringEngine.getAllComponents());
  }, [wiringEngine]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.fillStyle = '#0b132b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Apply transformations
    ctx.save();
    ctx.translate(offset.x, offset.y);
    ctx.scale(scale, scale);

    // Draw grid
    drawGrid(ctx, canvas.width, canvas.height, scale);

    // Draw components
    components.forEach((component) => {
      drawComponent(ctx, component, selectedComponent === component.id);
    });

    // Draw wires
    const circuit = wiringEngine.getCircuit();
    circuit.edges.forEach((edge: any) => {
      drawWire(ctx, edge, circuit);
    });

    ctx.restore();
  }, [components, wiringEngine, scale, offset, selectedComponent]);

  const drawGrid = (ctx: CanvasRenderingContext2D, width: number, height: number, scale: number) => {
    const gridSize = 20 * scale;
    ctx.strokeStyle = '#1c2541';
    ctx.lineWidth = 1;

    for (let x = 0; x < width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    for (let y = 0; y < height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  };

  const drawComponent = (ctx: CanvasRenderingContext2D, component: ComponentModel, isSelected: boolean) => {
    const circuit = wiringEngine.getCircuit();
    const nodes = circuit.nodes.filter((n: any) => n.componentId === component.id);

    if (nodes.length === 0) return;

    // Calculate bounding box
    const minX = Math.min(...nodes.map((n: any) => n.position.x));
    const minY = Math.min(...nodes.map((n: any) => n.position.y));
    const maxX = Math.max(...nodes.map((n: any) => n.position.x));
    const maxY = Math.max(...nodes.map((n: any) => n.position.y));

    const width = maxX - minX + 40;
    const height = maxY - minY + 40;

    // Draw component body
    ctx.fillStyle = isSelected ? '#00f0ff' : '#0b3d91';
    ctx.strokeStyle = isSelected ? '#00f0ff' : '#00f0ff';
    ctx.lineWidth = isSelected ? 2 : 1;

    ctx.fillRect(minX - 20, minY - 20, width, height);
    ctx.strokeRect(minX - 20, minY - 20, width, height);

    // Draw component name
    ctx.fillStyle = '#ffffff';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(component.name, minX + width / 2 - 20, minY + height / 2 - 20);

    // Draw pins
    component.pins.forEach((pin: any) => {
      const node = nodes.find((n: any) => n.pinId === pin.id);
      if (node) {
        ctx.fillStyle = '#ff6b6b';
        ctx.beginPath();
        ctx.arc(node.position.x, node.position.y, 4, 0, Math.PI * 2);
        ctx.fill();

        // Draw pin name
        ctx.fillStyle = '#ffffff';
        ctx.font = '10px Arial';
        ctx.textAlign = 'left';
        ctx.fillText(pin.name, node.position.x + 8, node.position.y + 4);
      }
    });
  };

  const drawWire = (ctx: CanvasRenderingContext2D, edge: any, circuit: any) => {
    const fromNode = circuit.nodes.find((n: any) => n.id === edge.fromNode);
    const toNode = circuit.nodes.find((n: any) => n.id === edge.toNode);

    if (!fromNode || !toNode) return;

    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fromNode.position.x, fromNode.position.y);

    if (edge.wirePath && edge.wirePath.length > 0) {
      edge.wirePath.forEach((point: Vector2, index: number) => {
        if (index === 0) {
          ctx.moveTo(point.x, point.y);
        } else {
          ctx.lineTo(point.x, point.y);
        }
      });
    } else {
      ctx.lineTo(toNode.position.x, toNode.position.y);
    }

    ctx.stroke();
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left - offset.x) / scale;
    const y = (e.clientY - rect.top - offset.y) / scale;

    // Check if clicking on a component
    const circuit = wiringEngine.getCircuit();
    let clickedComponent: string | null = null;

    for (const component of components) {
      const nodes = circuit.nodes.filter((n: any) => n.componentId === component.id);
      if (nodes.length > 0) {
        const minX = Math.min(...nodes.map((n: any) => n.position.x)) - 20;
        const minY = Math.min(...nodes.map((n: any) => n.position.y)) - 20;
        const maxX = Math.max(...nodes.map((n: any) => n.position.x)) + 20;
        const maxY = Math.max(...nodes.map((n: any) => n.position.y)) + 20;

        if (x >= minX && x <= maxX && y >= minY && y <= maxY) {
          clickedComponent = component.id;
          break;
        }
      }
    }

    if (clickedComponent) {
      setSelectedComponent(clickedComponent);
      onComponentSelect?.(clickedComponent);
    } else {
      setIsDragging(true);
      setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging) return;

    const newOffset = {
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    };

    setOffset(newOffset);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setScale((prev) => Math.max(0.1, Math.min(5, prev * delta)));
  };

  return (
    <canvas
      ref={canvasRef}
      width={1200}
      height={800}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onWheel={handleWheel}
      style={{
        border: '1px solid #00f0ff',
        cursor: isDragging ? 'grabbing' : 'grab',
        backgroundColor: '#0b132b',
      }}
    />
  );
};
