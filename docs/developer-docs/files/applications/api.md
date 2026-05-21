# API
Backend service providing centralized API endpoints with AdonisJS.
```bash
moon project api 
```
**Alias**: `@pentacore/api`

## Depends on:
- validators                                                                                                             
- utils                                                                                                                
- models  

## Tags:
- adonis
- api
- backend    

## Tasks
**build**                                                                                                                                                                            
› `node ace build `          

**dev**                                                                                                                                                                              
› `node ace serve --hmr`    

**format**                                                                                                                                                                           
› `prettier --write . `           

**install**                                                                                                                                                                          
› `cd build && pnpm i --prod`      

**lint**                                                                                                                                                                             
› `eslint .`                      

**start**                                                                                                                                                                            
› `node build/bin/server.js`    

**test**                                                                                                                                                                             
› `node ace test`                                          

**typecheck**                                                                                                                                                                       
› `tsc --noEmit --pretty`   