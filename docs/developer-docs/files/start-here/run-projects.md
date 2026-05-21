# Running projects
> Moon lets you run commands from the root of the repository,
> running native commands directly into project folders is still possible

> See` moon.yml` files from repositories for available commands

## Tasks
Tasks are defined in the `moon.yml` file located at the root of each project. They are used to automate common workflows such as building, testing, and deploying applications.
command:
```bash
moon run <project-name>:<task-name>
```

 **e.g.** To run tests for the `store` application:
```bash
moon run store:test
```

To see all available projects:
```bash
moon query projects
 ```

To see all available tasks for a specific project:
```bash
moon project <project>
```
