import React from 'react';
import { Group, Rect, Circle, Line, Text, Path } from 'react-konva';
import type { ComponentResponse } from '../../types/api';
import type { PinConnection } from '../../types/canvas';

interface ComponentSymbolProps {
  component: ComponentResponse;
  x: number;
  y: number;
  rotation?: number;
  scale?: number;
  selected?: boolean;
  reference?: string;
  value?: string;
  showLabels?: boolean;
}

// Helper function to get pin positions for a component
const getComponentPins = (component: ComponentResponse, x: number, y: number, rotation: number = 0): PinConnection[] => {
  const symbolType = getSymbolType(component);
  
  // Define standard pin positions for different component types
  const pinTemplates: Record<string, Array<{x: number, y: number, name: string}>> = {
    resistor: [
      { x: -25, y: 0, name: '1' },
      { x: 25, y: 0, name: '2' }
    ],
    capacitor: [
      { x: -25, y: 0, name: '1' },
      { x: 25, y: 0, name: '2' }
    ],
    inductor: [
      { x: -25, y: 0, name: '1' },
      { x: 25, y: 0, name: '2' }
    ],
    diode: [
      { x: -25, y: 0, name: 'A' },
      { x: 25, y: 0, name: 'K' }
    ],
    led: [
      { x: -25, y: 0, name: 'A' },
      { x: 25, y: 0, name: 'K' }
    ],
    transistor: [
      { x: -25, y: 0, name: 'B' },
      { x: 8, y: -20, name: 'C' },
      { x: 8, y: 20, name: 'E' }
    ],
    ic: [
      { x: -30, y: -10, name: '1' },
      { x: -30, y: -5, name: '2' },
      { x: -30, y: 0, name: '3' },
      { x: -30, y: 5, name: '4' },
      { x: 30, y: -10, name: '8' },
      { x: 30, y: -5, name: '7' },
      { x: 30, y: 0, name: '6' },
      { x: 30, y: 5, name: '5' }
    ],
    generic: [
      { x: -20, y: 0, name: '1' },
      { x: 20, y: 0, name: '2' }
    ]
  };
  
  const template = pinTemplates[symbolType] || pinTemplates.generic;
  const radians = (rotation * Math.PI) / 180;
  
  return template.map(pin => {
    // Apply rotation transformation
    const rotatedX = pin.x * Math.cos(radians) - pin.y * Math.sin(radians);
    const rotatedY = pin.x * Math.sin(radians) + pin.y * Math.cos(radians);
    
    return {
      pinNumber: pin.name,
      position: {
        x: x + rotatedX,
        y: y + rotatedY
      },
      net: undefined
    };
  });
};

// Helper function to get symbol based on component type
const getSymbolType = (component: ComponentResponse): string => {
  const type = component.component_type?.toLowerCase() || '';
  const name = component.name?.toLowerCase() || '';
  
  // Check component type first
  if (type.includes('resistor') || name.includes('resistor') || name.includes('ohm') || component.reference_prefix === 'R') {
    return 'resistor';
  }
  if (type.includes('capacitor') || name.includes('capacitor') || name.includes('cap') || component.reference_prefix === 'C') {
    return 'capacitor';
  }
  if (type.includes('inductor') || name.includes('inductor') || name.includes('coil') || component.reference_prefix === 'L') {
    return 'inductor';
  }
  if (type.includes('diode') || name.includes('diode') || component.reference_prefix === 'D') {
    return 'diode';
  }
  if (type.includes('transistor') || name.includes('transistor') || name.includes('mosfet') || name.includes('bjt') || component.reference_prefix === 'Q') {
    return 'transistor';
  }
  if (type.includes('ic') || type.includes('microcontroller') || type.includes('mcu') || name.includes('atmega') || name.includes('pic') || component.reference_prefix === 'U') {
    return 'ic';
  }
  if (type.includes('connector') || name.includes('connector') || name.includes('header') || component.reference_prefix === 'J') {
    return 'connector';
  }
  if (type.includes('switch') || name.includes('switch') || name.includes('button') || component.reference_prefix === 'SW') {
    return 'switch';
  }
  if (type.includes('crystal') || name.includes('crystal') || name.includes('oscillator') || component.reference_prefix === 'Y') {
    return 'crystal';
  }
  if (type.includes('fuse') || name.includes('fuse') || component.reference_prefix === 'F') {
    return 'fuse';
  }
  if (type.includes('led') || name.includes('led') || component.reference_prefix === 'LED') {
    return 'led';
  }
  if (type.includes('power') || name.includes('power') || name.includes('supply') || component.reference_prefix === 'PS') {
    return 'power';
  }
  
  return 'generic';
};

// Resistor symbol
const ResistorSymbol: React.FC<{ selected: boolean }> = ({ selected }) => (
  <Group>
    {/* Body */}
    <Rect
      x={-15}
      y={-6}
      width={30}
      height={12}
      fill="white"
      stroke={selected ? "#f59e0b" : "#374151"}
      strokeWidth={selected ? 2 : 1.5}
    />
    {/* Zigzag pattern */}
    <Path
      data="M-12,-3 L-8,3 L-4,-3 L0,3 L4,-3 L8,3 L12,-3"
      stroke={selected ? "#f59e0b" : "#374151"}
      strokeWidth={1.5}
      fill="transparent"
    />
    {/* Leads */}
    <Line points={[-25, 0, -15, 0]} stroke="#374151" strokeWidth={1.5} />
    <Line points={[15, 0, 25, 0]} stroke="#374151" strokeWidth={1.5} />
    {/* Connection points */}
    <Circle x={-25} y={0} radius={1.5} fill="#374151" />
    <Circle x={25} y={0} radius={1.5} fill="#374151" />
  </Group>
);

// Capacitor symbol
const CapacitorSymbol: React.FC<{ selected: boolean }> = ({ selected }) => (
  <Group>
    {/* Left plate */}
    <Line 
      points={[-3, -12, -3, 12]} 
      stroke={selected ? "#f59e0b" : "#374151"} 
      strokeWidth={2} 
    />
    {/* Right plate */}
    <Line 
      points={[3, -12, 3, 12]} 
      stroke={selected ? "#f59e0b" : "#374151"} 
      strokeWidth={2} 
    />
    {/* Leads */}
    <Line points={[-25, 0, -3, 0]} stroke="#374151" strokeWidth={1.5} />
    <Line points={[3, 0, 25, 0]} stroke="#374151" strokeWidth={1.5} />
    {/* Connection points */}
    <Circle x={-25} y={0} radius={1.5} fill="#374151" />
    <Circle x={25} y={0} radius={1.5} fill="#374151" />
  </Group>
);

// Inductor symbol
const InductorSymbol: React.FC<{ selected: boolean }> = ({ selected }) => (
  <Group>
    {/* Coil arcs */}
    {[-12, -6, 0, 6, 12].map((x, i) => (
      <Path
        key={i}
        data={`M${x-3},0 A3,3 0 0,0 ${x+3},0`}
        stroke={selected ? "#f59e0b" : "#374151"}
        strokeWidth={1.5}
        fill="transparent"
      />
    ))}
    {/* Leads */}
    <Line points={[-25, 0, -15, 0]} stroke="#374151" strokeWidth={1.5} />
    <Line points={[15, 0, 25, 0]} stroke="#374151" strokeWidth={1.5} />
    {/* Connection points */}
    <Circle x={-25} y={0} radius={1.5} fill="#374151" />
    <Circle x={25} y={0} radius={1.5} fill="#374151" />
  </Group>
);

// Diode symbol
const DiodeSymbol: React.FC<{ selected: boolean }> = ({ selected }) => (
  <Group>
    {/* Triangle (anode) */}
    <Path
      data="M-8,-8 L8,0 L-8,8 Z"
      fill="white"
      stroke={selected ? "#f59e0b" : "#374151"}
      strokeWidth={selected ? 2 : 1.5}
    />
    {/* Cathode line */}
    <Line 
      points={[8, -8, 8, 8]} 
      stroke={selected ? "#f59e0b" : "#374151"} 
      strokeWidth={2} 
    />
    {/* Leads */}
    <Line points={[-25, 0, -8, 0]} stroke="#374151" strokeWidth={1.5} />
    <Line points={[8, 0, 25, 0]} stroke="#374151" strokeWidth={1.5} />
    {/* Connection points */}
    <Circle x={-25} y={0} radius={1.5} fill="#374151" />
    <Circle x={25} y={0} radius={1.5} fill="#374151" />
  </Group>
);

// Transistor symbol (NPN)
const TransistorSymbol: React.FC<{ selected: boolean }> = ({ selected }) => (
  <Group>
    {/* Base line */}
    <Line 
      points={[-8, -12, -8, 12]} 
      stroke={selected ? "#f59e0b" : "#374151"} 
      strokeWidth={2} 
    />
    {/* Collector */}
    <Line points={[-8, -6, 8, -12]} stroke="#374151" strokeWidth={1.5} />
    {/* Emitter */}
    <Line points={[-8, 6, 8, 12]} stroke="#374151" strokeWidth={1.5} />
    {/* Arrow on emitter */}
    <Path
      data="M4,9 L8,12 L6,6"
      fill="#374151"
      stroke="#374151"
      strokeWidth={1}
    />
    {/* Leads */}
    <Line points={[-25, 0, -8, 0]} stroke="#374151" strokeWidth={1.5} />
    <Line points={[8, -12, 8, -20]} stroke="#374151" strokeWidth={1.5} />
    <Line points={[8, 12, 8, 20]} stroke="#374151" strokeWidth={1.5} />
    {/* Connection points */}
    <Circle x={-25} y={0} radius={1.5} fill="#374151" />
    <Circle x={8} y={-20} radius={1.5} fill="#374151" />
    <Circle x={8} y={20} radius={1.5} fill="#374151" />
  </Group>
);

// IC symbol
const ICSymbol: React.FC<{ selected: boolean }> = ({ selected }) => (
  <Group>
    {/* Main body */}
    <Rect
      x={-20}
      y={-15}
      width={40}
      height={30}
      fill="white"
      stroke={selected ? "#f59e0b" : "#374151"}
      strokeWidth={selected ? 2 : 1.5}
    />
    {/* Pin 1 indicator */}
    <Circle 
      x={-15} 
      y={-10} 
      radius={2} 
      fill={selected ? "#f59e0b" : "#374151"} 
    />
    {/* Pins (simplified - showing 8 pins) */}
    {[-10, -5, 0, 5].map((y, i) => (
      <React.Fragment key={i}>
        {/* Left pins */}
        <Line points={[-30, y, -20, y]} stroke="#374151" strokeWidth={1.5} />
        <Circle x={-30} y={y} radius={1.5} fill="#374151" />
        {/* Right pins */}
        <Line points={[20, y, 30, y]} stroke="#374151" strokeWidth={1.5} />
        <Circle x={30} y={y} radius={1.5} fill="#374151" />
      </React.Fragment>
    ))}
  </Group>
);

// Connector symbol
const ConnectorSymbol: React.FC<{ selected: boolean }> = ({ selected }) => (
  <Group>
    {/* Main body */}
    <Rect
      x={-12}
      y={-15}
      width={24}
      height={30}
      fill="white"
      stroke={selected ? "#f59e0b" : "#374151"}
      strokeWidth={selected ? 2 : 1.5}
    />
    {/* Pins (showing 4 pins) */}
    {[-8, -3, 3, 8].map((y, i) => (
      <React.Fragment key={i}>
        <Circle x={-8} y={y} radius={1.5} fill="#374151" />
        <Circle x={8} y={y} radius={1.5} fill="#374151" />
        <Line points={[-25, y, -8, y]} stroke="#374151" strokeWidth={1.5} />
        <Line points={[8, y, 25, y]} stroke="#374151" strokeWidth={1.5} />
        {/* Connection points */}
        <Circle x={-25} y={y} radius={1.5} fill="#374151" />
        <Circle x={25} y={y} radius={1.5} fill="#374151" />
      </React.Fragment>
    ))}
  </Group>
);

// LED symbol
const LEDSymbol: React.FC<{ selected: boolean }> = ({ selected }) => (
  <Group>
    {/* Triangle (anode) */}
    <Path
      data="M-8,-8 L8,0 L-8,8 Z"
      fill="white"
      stroke={selected ? "#f59e0b" : "#374151"}
      strokeWidth={selected ? 2 : 1.5}
    />
    {/* Cathode line */}
    <Line 
      points={[8, -8, 8, 8]} 
      stroke={selected ? "#f59e0b" : "#374151"} 
      strokeWidth={2} 
    />
    {/* Light rays */}
    <Path
      data="M12,-12 L16,-8 M14,-10 L18,-6 M12,-6 L16,-2 M14,-4 L18,0"
      stroke={selected ? "#f59e0b" : "#374151"}
      strokeWidth={1}
    />
    {/* Leads */}
    <Line points={[-25, 0, -8, 0]} stroke="#374151" strokeWidth={1.5} />
    <Line points={[8, 0, 25, 0]} stroke="#374151" strokeWidth={1.5} />
    {/* Connection points */}
    <Circle x={-25} y={0} radius={1.5} fill="#374151" />
    <Circle x={25} y={0} radius={1.5} fill="#374151" />
  </Group>
);

// Switch symbol
const SwitchSymbol: React.FC<{ selected: boolean }> = ({ selected }) => (
  <Group>
    {/* Left contact */}
    <Circle x={-15} y={0} radius={2} fill="#374151" />
    {/* Right contact */}
    <Circle x={15} y={0} radius={2} fill="#374151" />
    {/* Switch blade */}
    <Line 
      points={[-13, 0, 10, -8]} 
      stroke={selected ? "#f59e0b" : "#374151"} 
      strokeWidth={2} 
    />
    {/* Leads */}
    <Line points={[-25, 0, -15, 0]} stroke="#374151" strokeWidth={1.5} />
    <Line points={[15, 0, 25, 0]} stroke="#374151" strokeWidth={1.5} />
    {/* Connection points */}
    <Circle x={-25} y={0} radius={1.5} fill="#374151" />
    <Circle x={25} y={0} radius={1.5} fill="#374151" />
  </Group>
);

// Crystal symbol
const CrystalSymbol: React.FC<{ selected: boolean }> = ({ selected }) => (
  <Group>
    {/* Crystal body */}
    <Rect
      x={-8}
      y={-12}
      width={16}
      height={24}
      fill="white"
      stroke={selected ? "#f59e0b" : "#374151"}
      strokeWidth={selected ? 2 : 1.5}
    />
    {/* Electrode plates */}
    <Line points={[-12, -12, -12, 12]} stroke="#374151" strokeWidth={1.5} />
    <Line points={[12, -12, 12, 12]} stroke="#374151" strokeWidth={1.5} />
    {/* Leads */}
    <Line points={[-25, 0, -12, 0]} stroke="#374151" strokeWidth={1.5} />
    <Line points={[12, 0, 25, 0]} stroke="#374151" strokeWidth={1.5} />
    {/* Connection points */}
    <Circle x={-25} y={0} radius={1.5} fill="#374151" />
    <Circle x={25} y={0} radius={1.5} fill="#374151" />
  </Group>
);

// Generic symbol
const GenericSymbol: React.FC<{ selected: boolean }> = ({ selected }) => (
  <Group>
    {/* Body */}
    <Rect
      x={-20}
      y={-10}
      width={40}
      height={20}
      fill="white"
      stroke={selected ? "#f59e0b" : "#374151"}
      strokeWidth={selected ? 2 : 1.5}
    />
    {/* Pins */}
    <Circle x={-20} y={0} radius={2} fill="#374151" />
    <Circle x={20} y={0} radius={2} fill="#374151" />
  </Group>
);

// Main component symbol renderer
export const ComponentSymbol: React.FC<ComponentSymbolProps> = ({
  component,
  x,
  y,
  rotation = 0,
  scale = 1,
  selected = false,
  reference,
  value,
  showLabels = true,
}) => {
  const symbolType = getSymbolType(component);
  
  const renderSymbol = () => {
    switch (symbolType) {
      case 'resistor':
        return <ResistorSymbol selected={selected} />;
      case 'capacitor':
        return <CapacitorSymbol selected={selected} />;
      case 'inductor':
        return <InductorSymbol selected={selected} />;
      case 'diode':
        return <DiodeSymbol selected={selected} />;
      case 'led':
        return <LEDSymbol selected={selected} />;
      case 'transistor':
        return <TransistorSymbol selected={selected} />;
      case 'ic':
        return <ICSymbol selected={selected} />;
      case 'connector':
        return <ConnectorSymbol selected={selected} />;
      case 'switch':
        return <SwitchSymbol selected={selected} />;
      case 'crystal':
        return <CrystalSymbol selected={selected} />;
      default:
        return <GenericSymbol selected={selected} />;
    }
  };

  return (
    <Group
      x={x}
      y={y}
      rotation={rotation}
      scaleX={scale}
      scaleY={scale}
    >
      {renderSymbol()}
      
      {/* Labels */}
      {showLabels && (
        <Group>
          {/* Reference */}
          <Text
            x={-30}
            y={-25}
            text={reference || `${component.reference_prefix}?`}
            fontSize={10}
            fill={selected ? "#f59e0b" : "#374151"}
            fontFamily="Arial"
            fontStyle="bold"
          />
          
          {/* Value */}
          <Text
            x={-30}
            y={25}
            text={value || component.name}
            fontSize={8}
            fill="#6b7280"
            fontFamily="Arial"
            width={60}
            ellipsis={true}
          />
        </Group>
      )}
      
      {/* Selection indicator */}
      {selected && (
        <Rect
          x={-35}
          y={-30}
          width={70}
          height={60}
          stroke="#f59e0b"
          strokeWidth={1}
          dash={[3, 3]}
          fill="transparent"
        />
      )}
    </Group>
  );
};

// Export the pin calculation function
export { getComponentPins };
