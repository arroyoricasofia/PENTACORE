# Project Structure
The project is organized into several key directories and files to help you navigate and understand its structure.
- - -

![projects_graph](../assets/projects_graph.png)
The project is split into two parts: `applications` and `packages`. 
 
`applications` are deployable projects, such as web applications and services.
> **e.g.** [`store`](../applications/store), [`portal`](../applications/portal), [`internal`](../applications/internal), [`api`](../applications/api), and [`model`](../applications/model)

`packages` are shared libraries and utilities used across multiple applications.
> **e.g.** [`ui`](../applications/packages#ui), [`models`](../applications/packages#models), [`styles`](../applications/packages#styles), [`utils`](../applications/packages#utils), [`validators`](../applications/packages#validators)

To visualize the relationships between projects in the monorepo:
```bash
moon project graph
```
- - -
## Directory Structure
```plaintext
frontend/    
    ├── apps/   
        ├── internal/                     
        ├── portal/              
        ├── store/                   
    ├── libs/
        ├── ui /
            ├── spartan/         <- Spartan components, import from here
            ├── components/  <- Custom Created Components
        ├── styes/
            ├──global.scss      <- Inherited by every angular application, modify accordingly
            ├──mixins.scss      
            ├──variables.scss
    ├── angular.json
    
backend/
    ├── api/                 
        ├──    tests/ 
    ├── model/                
     
packages/             
    ├── models/                 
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

**e.g.** to use the `User` model  inside `models` package in an angular application:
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