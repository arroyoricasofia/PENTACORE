# Project Structure
The project is organized into several key directories and files to help you navigate and understand its structure.
- - -

![projects_graph](../assets/projects_graph.png)
The project is split into two parts: `applications` and `packages`. 
 
`applications` are deployable projects, such as web applications and services.
> **e.g.** [`store`](../applications/store), [`portal`](../applications/portal), [`system`](../applications/system),  [`internal`](../applications/internal), [`api`](../applications/api), and [`model`](../applications/model)

`packages` are shared libraries and utilities used across multiple applications.
> **e.g.** [`ui`](../applications/packages#ui), [`models`](../applications/packages#models), [`styles`](../applications/packages#styles), [`utils`](../applications/packages#utils), [`validators`](../applications/packages#validators)

To visualize the relationships between projects in the monorepo:
```bash
moon project graph
```
- - -
## Directory Structure
```plaintext
apps/
    ├── api/                 
    ├── internal/         
    ├── model/                
    ├── portal/              
    ├── store/               
    ├── system/             
    ├── tests/                
packages/             
    ├── models/          
    ├── styles/          
    ├── ui/             
    ├── utils/           
    └── validators/       
.moon/                  
    ├── toolchain.yml            
    ├── workspace.yml   
docs/        
README.md                 
pnpm-workspace.yaml      
tsconfig.json          <- TypeScript configuration for the monorepo (Inherited by projects)
```
## Using shared packages
Shared packages can be imported into application projects as needed. 

Use the package name prefixed with `@pentacore/` to import components, objects, and utilities from shared packages.

**e.g.** to use the `Button` component inside `ui` package in an angular application:
```typescript
import { Button } from '@pentacore/ui';
```
> **Note:** Not all packages are compatible with every application technology. Ensure that the package you are importing is compatible with the application's framework and runtime environment.

## Project Dependencies
Projects can depend on other projects within the monorepo. These dependencies are managed by Moonrepo and are defined in each project's `moon.yml` file.
 
To see all dependencies for a specific project:
```bash
moon project <project>
```

## Technologies Used
### Moonrepo
- Commands run from root repository
- CI Configuration
- Dependency Management

### Frontend
#### Angular
* Angular SSR
    * Render pages on the server for speed
    * Speed up initial loading time
    * Use mainly for customer-side pages
    * Hydrate into frontend after loading for responses to work
* SCSS
    * General styling between components and pages
* Tailwind
    * For small, component-specific styles
    * Use very sparingly

### Backend
#### AdonisJS
* VineJS: Builtin testing
* Session-auth: Authentication by storing in cookies and DB

#### Python
* FastAPI

#### LightBGM
* AI Model Training and Inference
* Numpy and other libraries included

### Database
#### PostgreSQL
* Main database for ERP and E-commerce
* Used with AdonisJS ORM