import type { ComponentResponse } from '../types/api';
import { componentApi } from '../api/services';

// Cache for resolved parent symbols to avoid repeated API calls
const parentSymbolCache = new Map<string, ComponentResponse | null>();

// Extract parent symbol name from extends declaration
export const extractParentSymbolName = (symbolData: string): string | null => {
  const extendsMatch = symbolData.match(/\(extends\s+"([^"]+)"\)/);
  return extendsMatch ? extendsMatch[1] : null;
};

// Check if a component uses extends
export const isExtendedSymbol = (component: ComponentResponse): boolean => {
  return !!(component.symbol_data?.includes('(extends '));
};

// Resolve a component to its renderable form (either itself or its parent)
export const resolveSymbolForRendering = async (component: ComponentResponse): Promise<ComponentResponse> => {
  // If it's not an extended symbol, return as-is
  if (!isExtendedSymbol(component)) {
    return component;
  }

  const parentName = extractParentSymbolName(component.symbol_data!);
  if (!parentName) {
    return component; // Fallback to original if we can't parse the parent name
  }

  // Create cache key
  const cacheKey = `${component.library_name}:${parentName}`;

  // Check cache first
  if (parentSymbolCache.has(cacheKey)) {
    const cached = parentSymbolCache.get(cacheKey);
    if (cached) {
      return cached;
    }
    return component; // Return original if cached result was null
  }

  try {
    // Search for the parent symbol in the same library
    const results = await componentApi.search({
      search_query: parentName,
      library_name: component.library_name,
      is_active: true
    });
    
    // Find exact match by symbol_name that is not itself extended
    const parent = results.find(c => 
      c.symbol_name === parentName && 
      c.symbol_data && 
      !c.symbol_data.includes('(extends ')
    );

    if (parent) {
      // Cache the result
      parentSymbolCache.set(cacheKey, parent);
      return parent;
    } else {
      // Cache the null result to avoid repeated failed lookups
      parentSymbolCache.set(cacheKey, null);
      return component;
    }
  } catch (error) {
    console.error(`Failed to fetch parent symbol ${parentName}:`, error);
    // Cache the null result
    parentSymbolCache.set(cacheKey, null);
    return component;
  }
};

// Clear the cache (useful for testing or when symbols are updated)
export const clearSymbolCache = (): void => {
  parentSymbolCache.clear();
};