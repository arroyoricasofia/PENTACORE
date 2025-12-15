# Tests
End-to-end and load testing suites for the applications.
```bash
moon project tests 
```
**Alias**: `@pentacore/tests`

## Depends on:
- [validators](./packages#validators)
- [utils](./packages#utils)
- [models](./packages#models)

## Tags
- playwright
- artillery
- end-to-end
- tests

## Tasks
**artillery-run:**                                                                                                                                                                    
› `artillery run`        
> Use as `moon run tests:artillery-run -- artillery<file-name>.yml` to run artillery `.yml` file.

**codegen:**                                                                                                                                                                          
› `pnpm exec playwright codegen`                     

**test:**                                                                                                                                                                             
› `pnpm exec playwright test`                  

**test-chrome:**                                                                                                                                                                      
› `pnpm exec playwright test --project=chromium`  

**test-debug:**                                                                                                                                                                       
› `pnpm exec playwright test --debug`        

**test-ui:**                                                                                                                                                                          
› `pnpm exec playwright test --ui`                                                                                                                                                
