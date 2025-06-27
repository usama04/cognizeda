# Development Rules for AI First CAD

## 🚫 Strict Prohibitions

### 1. NO TEST SCRIPTS
- **DO NOT CREATE ANY TEST SCRIPTS**
- All testing is done manually by the developer
- No unit tests, integration tests, or test files

### 2. NO DOCUMENTATION GENERATION
- **DO NOT CREATE FIX DOCUMENTATION OR SUMMARY FILES**
- No documentation files until explicitly requested
- Code comments should be detailed and comprehensive

### 3. NO TEMPLATES OR EXAMPLES
- **NO TEMPLATE CODE** based on examples or use cases
- Examples like "Voltage Divider" are just illustrations, not templates
- Keep the system completely generalized
- No hardcoded use cases or specific implementations

### 4. NO HARDCODED ITEMS
- **DO NOT HARDCODE FOOTPRINTS, SYMBOLS, OR ANYTHING ELSE**
- Everything needs to rely on kicad format and the kicad files either generated or uploaded.

## ✅ Development Principles

### 1. SIMPLICITY
- This is a prototype - **DO NOT OVER-COMPLICATE**
- Choose simple solutions over complex ones
- Avoid unnecessary abstractions

### 2. GENERALIZATION
- Keep the system as generalized as possible
- Every system must be generated dynamically from user descriptions
- No assumptions about specific use cases

### 3. CODE QUALITY
- While avoiding documentation files, ensure:
  - Detailed inline comments
  - Clear variable and function names
  - Logical code organization

## 📝 When Making Changes

### 1. MODIFY EXISTING CODE
- Fix issues in place rather than creating new files
- Update existing implementations
- Remove any fallback or template code found

### 2. MAINTAIN BACKWARDS COMPATIBILITY
- Ensure changes don't break existing functionality
- Test impact on both simple and complex workflows
- Preserve external API interfaces

### 3. Do Not use Artefacts tool to generate code
- You can write and modify files directly into the project folder.

## 🔧 Technical Guidelines

### 1. ERROR HANDLING
- Implement proper error handling without test scripts
- Use defensive programming for AI-generated content
- Provide clear error messages

### 2. KICAD FILE GENERATION (CRITICAL)
- **kiutils library has serious serialization issues with complex symbols**
- When symbols contain `kicad_symbol_lib` wrappers (from .kicad_sym files), kiutils corrupts the output
- **ALWAYS post-process generated .kicad_sch files to fix:**
  - Remove `(kicad_symbol_lib ...)` wrappers inside `lib_symbols`
  - Ensure proper symbol structure with `(symbol "LibName:SymbolName" ...)`
  - Fix orphaned symbol properties and sub-units
  - Remove duplicate symbol definitions outside `lib_symbols`
- **Common kiutils failures:**
  - Flattens nested symbol structures
  - Doesn't properly serialize symbols from database
  - Creates malformed S-expressions when symbols have complex properties
  - Duplicates content in unexpected places
