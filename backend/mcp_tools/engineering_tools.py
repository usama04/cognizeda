"""
Additional engineering tools for circuit analysis and design assistance.
"""
from typing import Dict, List, Optional, Any


async def validate_circuit_tool(
    canvas_json: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Validate a circuit design for electrical rule violations.
    Performs basic ERC (Electrical Rules Check).
    
    Args:
        canvas_json: Circuit design to validate
    
    Returns:
        {
            "valid": bool,
            "errors": list of error messages,
            "warnings": list of warnings,
            "summary": str
        }
    """
    errors = []
    warnings = []
    
    try:
        objects = canvas_json.get('objects', [])
        components = [obj for obj in objects if obj.get('type') == 'component']
        wires = [obj for obj in objects if obj.get('type') == 'wire']
        
        # Check for unconnected power pins
        for comp in components:
            if not comp.get('componentData'):
                warnings.append(f"Component {comp.get('reference', 'unknown')} missing component data")
        
        # Check for floating wires
        if not wires and len(components) > 1:
            warnings.append("Multiple components but no wires - check connections")
        
        # Check for missing ground
        has_ground = any(
            'GND' in obj.get('text', '').upper() or 'ground' in obj.get('text', '').lower()
            for obj in objects if obj.get('type') == 'net_label'
        )
        if len(components) > 0 and not has_ground:
            warnings.append("No ground net found - consider adding ground connection")
        
        # Check for missing power
        has_power = any(
            'VCC' in obj.get('text', '').upper() or 'VDD' in obj.get('text', '').upper()
            for obj in objects if obj.get('type') == 'net_label'
        )
        if len(components) > 1 and not has_power:
            warnings.append("No power net found - check power connections")
        
        return {
            "valid": len(errors) == 0,
            "errors": errors,
            "warnings": warnings,
            "summary": f"Validation complete: {len(errors)} errors, {len(warnings)} warnings",
            "success": True
        }
    except Exception as e:
        return {
            "valid": False,
            "errors": [str(e)],
            "warnings": [],
            "summary": f"Validation failed: {str(e)}",
            "success": False
        }


async def suggest_improvements_tool(
    canvas_json: Dict[str, Any],
    focus: Optional[str] = None
) -> Dict[str, Any]:
    """
    Suggest improvements for a circuit design.
    
    Args:
        canvas_json: Circuit to analyze
        focus: Optional focus area (power, signal_integrity, cost, size)
    
    Returns:
        {
            "suggestions": list of improvement suggestions,
            "summary": str
        }
    """
    suggestions = []
    
    try:
        objects = canvas_json.get('objects', [])
        components = [obj for obj in objects if obj.get('type') == 'component']
        
        # Suggest decoupling capacitors
        has_decoupling = any(
            comp.get('reference', '').startswith('C') and
            'decoupling' in comp.get('value', '').lower()
            for comp in components
        )
        if not has_decoupling and len(components) > 2:
            suggestions.append({
                "type": "power_integrity",
                "priority": "high",
                "suggestion": "Add decoupling capacitors (0.1µF) near ICs for power supply filtering"
            })
        
        # Suggest pull-up/pull-down resistors for inputs
        suggestions.append({
            "type": "signal_integrity",
            "priority": "medium",
            "suggestion": "Verify all digital inputs have pull-up or pull-down resistors to prevent floating"
        })
        
        # Component organization
        if len(components) > 5:
            suggestions.append({
                "type": "layout",
                "priority": "low",
                "suggestion": "Group related components together (e.g., power supply, signal processing, output stage)"
            })
        
        return {
            "suggestions": suggestions,
            "summary": f"Generated {len(suggestions)} improvement suggestions",
            "success": True
        }
    except Exception as e:
        return {
            "suggestions": [],
            "summary": f"Error generating suggestions: {str(e)}",
            "success": False,
            "error": str(e)
        }


async def explain_design_tool(
    canvas_json: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Explain what a circuit design does and how it works.
    
    Args:
        canvas_json: Circuit to explain
    
    Returns:
        {
            "explanation": str,
            "components_used": list,
            "circuit_type": str,
            "summary": str
        }
    """
    try:
        objects = canvas_json.get('objects', [])
        components = [obj for obj in objects if obj.get('type') == 'component']
        wires = [obj for obj in objects if obj.get('type') == 'wire']
        
        component_list = [
            f"{comp.get('reference', '?')}: {comp.get('value', 'unknown')}"
            for comp in components
        ]
        
        # Basic circuit type detection
        circuit_type = "Unknown"
        if any('opamp' in str(comp).lower() or 'LM' in comp.get('reference', '') for comp in components):
            circuit_type = "Operational Amplifier Circuit"
        elif any(comp.get('reference', '').startswith('Q') for comp in components):
            circuit_type = "Transistor Circuit"
        elif any(comp.get('reference', '').startswith('D') for comp in components):
            circuit_type = "Diode Circuit"
        
        explanation = f"This {circuit_type} contains {len(components)} components and {len(wires)} connections."
        
        return {
            "explanation": explanation,
            "components_used": component_list,
            "circuit_type": circuit_type,
            "summary": f"Circuit analysis complete: {circuit_type}",
            "success": True
        }
    except Exception as e:
        return {
            "explanation": "",
            "components_used": [],
            "circuit_type": "Unknown",
            "summary": f"Error analyzing circuit: {str(e)}",
            "success": False,
            "error": str(e)
        }


async def calculate_values_tool(
    circuit_type: str,
    parameters: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Calculate component values for common circuits.
    
    Args:
        circuit_type: Type of circuit (voltage_divider, rc_filter, gain_stage, etc.)
        parameters: Circuit parameters (e.g., {"vin": 12, "vout": 5, "current": 0.01})
    
    Returns:
        {
            "calculated_values": dict,
            "formulas_used": list,
            "summary": str
        }
    """
    try:
        calculated = {}
        formulas = []
        
        if circuit_type == "voltage_divider":
            vin = parameters.get('vin', 0)
            vout = parameters.get('vout', 0)
            r1 = parameters.get('r1', 10000)  # Default 10k
            
            if vin and vout and r1:
                r2 = r1 * vout / (vin - vout)
                calculated['r1'] = r1
                calculated['r2'] = round(r2, 2)
                formulas.append("R2 = R1 * Vout / (Vin - Vout)")
        
        elif circuit_type == "rc_filter":
            cutoff_freq = parameters.get('cutoff_frequency', 0)
            capacitance = parameters.get('capacitance', 0.0000001)  # Default 100nF
            
            if cutoff_freq and capacitance:
                resistance = 1 / (2 * 3.14159 * cutoff_freq * capacitance)
                calculated['resistance'] = round(resistance, 2)
                calculated['capacitance'] = capacitance
                formulas.append("R = 1 / (2π * f * C)")
        
        elif circuit_type == "non_inverting_gain":
            gain = parameters.get('gain', 1)
            r1 = parameters.get('r1', 1000)
            
            if gain > 1:
                r2 = r1 * (gain - 1)
                calculated['r1'] = r1
                calculated['r2'] = round(r2, 2)
                calculated['gain'] = gain
                formulas.append("Gain = 1 + (R2/R1)")
        
        return {
            "calculated_values": calculated,
            "formulas_used": formulas,
            "summary": f"Calculated {len(calculated)} values for {circuit_type}",
            "success": True
        }
    except Exception as e:
        return {
            "calculated_values": {},
            "formulas_used": [],
            "summary": f"Error calculating values: {str(e)}",
            "success": False,
            "error": str(e)
        }

