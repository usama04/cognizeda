// Button visibility fix script
// This ensures all buttons are visible by applying proper styles

export function fixButtonVisibility() {
  // Apply fixes after a short delay to ensure all elements are rendered
  setTimeout(() => {
    // Get all buttons
    const buttons = document.querySelectorAll('button, [role="button"], input[type="button"], input[type="submit"]');
    
    buttons.forEach(button => {
      const computedStyle = window.getComputedStyle(button);
      const bgColor = computedStyle.backgroundColor;
      const textColor = computedStyle.color;
      const borderColor = computedStyle.borderColor;
      
      // Check if button has poor visibility
      const isLightText = isColorLight(textColor);
      const isLightBg = isColorLight(bgColor);
      const isLightBorder = isColorLight(borderColor);
      
      // Fix white on white or light on light
      if (isLightText && isLightBg) {
        // Check if it's meant to be a primary button
        if (button.textContent?.toLowerCase().includes('ok') || 
            button.textContent?.toLowerCase().includes('save') ||
            button.textContent?.toLowerCase().includes('create') ||
            button.textContent?.toLowerCase().includes('add') ||
            button.classList.toString().includes('bg-blue')) {
          // Make it a blue button
          button.style.backgroundColor = 'rgb(59, 130, 246)';
          button.style.color = 'white';
          button.style.border = 'none';
        } else {
          // Make it a secondary button
          button.style.backgroundColor = 'rgb(243, 244, 246)';
          button.style.color = 'rgb(31, 41, 55)';
          button.style.border = '1px solid rgb(107, 114, 128)';
        }
      }
      
      // Fix light borders
      if (isLightBorder && computedStyle.borderWidth !== '0px') {
        button.style.borderColor = 'rgb(107, 114, 128)';
      }
      
      // Ensure minimum contrast
      if (computedStyle.color === 'rgba(0, 0, 0, 0)' || 
          computedStyle.color === 'transparent') {
        button.style.color = 'rgb(31, 41, 55)';
      }
      
      // Add hover effect
      button.addEventListener('mouseenter', () => {
        if (!button.disabled) {
          button.style.opacity = '0.9';
        }
      });
      
      button.addEventListener('mouseleave', () => {
        button.style.opacity = '1';
      });
    });
  }, 100);
}

// Helper function to check if a color is light
function isColorLight(color: string): boolean {
  // Convert color to RGB
  const rgb = color.match(/\d+/g);
  if (!rgb || rgb.length < 3) return true;
  
  const r = parseInt(rgb[0]);
  const g = parseInt(rgb[1]);
  const b = parseInt(rgb[2]);
  
  // Calculate luminance
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  
  // Return true if color is light
  return luminance > 0.8;
}

// Run on DOM changes
export function setupButtonVisibilityObserver() {
  const observer = new MutationObserver(() => {
    fixButtonVisibility();
  });
  
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
  
  // Initial fix
  fixButtonVisibility();
}
