# Frontend
The frontend sits in under one Angular workspace, allowing for code sharing and consistency across multiple applications.

## Components
Shared components can be created in the `components` folder inside ui library located inside the `libs` folder, but you can also use [Spartan UI](https://www.spartan.ng) components located inside the `spartan` folder in the same `ui` library.

## Styles
Global styles, mixins, and variables are located in the `styles` folder inside the `libs` folder.
### Files
> `global.scss`

Is inherited by every Angular application, so modify it accordingly to apply global styles.
> `variables.scss`

Contains global style variables that can be used throughout the applications. Use these as much as possible instead of concrete values
> `mixins.scss`

Contains reusable style mixins that can be included in component styles. Use these for consistent styling patterns across the applications (screen sizes, margins, paddings, etc.)

### Dark Mode
Dark mode styles are also handled in the `global.scss` file. You can define dark mode specific styles using the `.dark` class. Not going to be in use for now

### Application Styling
As part of the CMS, styles will be overridden by user-defined styles from the database. Therefore, avoid hardcoding styles directly in components. Instead, use global styles, mixins, and variables to ensure consistency and flexibility.

### Tailwind
Use as sparingly as possible, use only for specific cases where utility-first CSS is more efficient than traditional styling methods. Avoid using Tailwind for general styling to maintain consistency with the global styles defined in `global.scss`.

## Testing
Using Jest for unit tests, located alongside component files. Use Angular Testing Library for better testing practices.