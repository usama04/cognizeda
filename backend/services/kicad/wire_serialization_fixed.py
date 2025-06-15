            # Add wire data if present
            if hasattr(schematic, '_wire_data') and schematic._wire_data:
                # Find where to insert wires (after symbols, before sheet_instances)
                wire_lines = []
                for wire in schematic._wire_data:
                    points = wire['points']
                    # Build the pts list with all points
                    pts_list = ' '.join([f'(xy {p["X"]} {p["Y"]})' for p in points])
                    wire_lines.append(f'  (wire (pts {pts_list}))')
                
                # Insert wires before sheet_instances
                if '(sheet_instances' in file_content:
                    parts = file_content.split('(sheet_instances')
                    file_content = parts[0] + '\n'.join(wire_lines) + '\n\n  (sheet_instances' + parts[1]
                    logger.info(f"Inserted {len(wire_lines)} wires with multiple segments")