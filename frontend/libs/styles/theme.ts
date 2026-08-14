import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';
export const PentacoreTheme = definePreset(Aura, {
  primitive: {
    blue: {
      50: '#F7FCFF', //badge bg
      100: '#dbeafe', //badge bg
      200: '#eaf7ff', //card selected background
      300: '#d2e7ff', //button selected background
      400: '#1d4ed9', //badge font color
      500: '#1565c0', //select button selected border
      600: '#0d47a1', //menu background
      700: '#083d77', //general color
    },

    yellow: {
      50: '#fffc9e', //badge bg
      200: '#ffd803', //button primary background
      100: '#FFEF82', //button primary hover background
      300: '#a16207', //badge font color
    },

    green: {
      50: '#cbffde', //badge bg
      100: '#15845d', //badge font color
      200: '#16a34a', //button confirm background
    },

    grey: {
      50: '#d8d9dc', //badge bg
      100: '#e5e7eb', //table border
      200: '#E3E2E2',
      300: '#b3b3b3', //select button unselected border
      400: '#a9a9a9', //general color
      500: '#757575', //general color
      600: '#5a5a5a', //secondary font color
      700: '#374151', //badge font color
    },

    purple: {
      50: '#e7e6ff', //badge bg
      100: '#4c4c79', //badge font color
      200: '#272343',
      300: '#a5b4fc',
      400: '#7c3aed',
    },

    orange: {
      50: '#f6b482', //badge bg
      100: '#b34700', //badge font color
      200: '#ff6600', //button maintenance background
    },

    red: {
      10: '#ffdcdc',
      50: '#ffc4c4', //badge bg
      100: '#b91c1c', //badge font color
      200: '#b91c1c', //button danger background
      300: '#dc2626', //button reject background
    },

    pink: {
      50: '#fce7f3', //badge bg
      100: '#db2777', //badge font color
      200: '#d63384', //button danger background
    },

    black: {
      50: '#000000', //general color
    },

    white: {
      50: '#ffffff', //general color
    },

    borderRadius: {
      none: '0',
      xs: '0.125rem',
      sm: '0.25rem',
      md: '0.375rem',
      lg: '0.5rem',
      xl: '0.75rem',
      '2xl': '1rem',
      '3xl': '2rem',
    },

    padding: {
      none: '0',
      xs: '0.125rem',
      sm: '0.25rem',
      md: '0.375rem',
      lg: '0.5rem',
      xl: '0.75rem',
      '2xl': '1rem',
      '3xl': '2rem',
    },

    margin: {
      none: '0',
      xs: '0.125rem',
      sm: '0.25rem',
      md: '0.375rem',
      lg: '0.5rem',
      xl: '0.75rem',
      '2xl': '1rem',
      '3xl': '2rem',
    },
  },

  semantic: {
    colorScheme: {
      light: {
        main: {
          background: '{blue.50}',
          color: '{black.50}',
        },

        primary: {
          background: '{primary.500}',
          hoverBackground: '{primary.600}',
          activeBackground: '{primary.700}',
          color: '{white.50}',
          hoverColor: '{white.50}',
          fontWeight: '600',
        },

        secondary: {
          background: '{yellow.200}',
          hoverBackground: '{yellow.100}',
          color: '{black.50}',
          hoverColor: '{white.50}',
        },

        success: {
          background: '{green.200}',
          color: '{white.50}',
        },

        warn: {
          background: '{orange.200}',
          color: '{white.50}',
        },

        danger: {
          background: '{red.200}',
          color: '{white.50}',
        },

        outline: {
          background: '{white.50}',
          borderColor: '{grey.100}',
          color: '{black.50}',
          hoverBackground: '{blue.600}',
          hoverColor: '{white.50}',
        },

        input: {
          borderColor: '{blue.600}',
        },
      },
    },
  },

  components: {
    button: {
      colorScheme: {
        light: {
          root: {
            primary: {
              background: '{semantic.primary.background}',
              hoverBackground: '{semantic.primary.hoverBackground}',
              activeBackground: '{semantic.primary.hoverBackground}',
              color: '{semantic.primary.color}',
              hoverColor: '{semantic.primary.hoverColor}',
              borderColor: 'transparent',
              hoverBorderColor: 'transparent',
              activeBorderColor: 'transparent',
            },
            secondary: {
              background: '{semantic.secondary.background}',
              hoverBackground: '{semantic.secondary.hoverBackground}',
              activeBackground: '{semantic.secondary.hoverBackground}',
              color: '{semantic.secondary.color}',
              hoverColor: '{semantic.secondary.color}',
              borderColor: 'transparent',
              hoverBorderColor: 'transparent',
              activeBorderColor: 'transparent',
            },
            success: {
              background: '{semantic.success.background}',
              color: '{semantic.success.color}',
            },
            warn: {
              background: '{semantic.warn.background}',
              color: '{semantic.warn.color}',
            },
            danger: {
              background: '{semantic.danger.background}',
              color: '{semantic.danger.color}',
            },
            contrast: {
              background: '{semantic.outline.background}',
              borderColor: '{semantic.outline.borderColor}',
              color: '{semantic.outline.color}',
              hoverBackground: '{semantic.outline.hoverBackground}',
              hoverColor: '{semantic.outline.hoverColor}',
            },
          },
        },
      },
    },

    tag: {
      colorScheme: {
        light: {
          primary: {
            background: '{green.50}',
            color: '{green.100}',
          },
          danger: {
            background: '{red.50}',
            color: '{red.100} ',
          },
          warn: {
            background: '{yellow.50}',
            color: '{yellow.300} ',
          },
          secondary: {
            background: '{grey.50}',
            color: '{grey.700}',
          },
        },
      },
    },

    checkbox: {
      colorScheme: {
        light: {
          root: {
            checkedBackground: '{semantic.primary.background}',
            checkedHoverBackground: '{semantic.primary.hoverBackground}',
            checkedBorderColor: '{semantic.primary.background}',
            checkedHoverBorderColor: '{semantic.primary.hoverBackground}',
          },
        },
      },
    },
  },
});
