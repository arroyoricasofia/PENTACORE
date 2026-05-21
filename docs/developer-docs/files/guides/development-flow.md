# Development Flow
Ensuring a smooth and efficient development process. Outlines the  development flow to maintain quality and consistency throughout the project.

## Branching
- **Main Branch**: The `main` branch contains the stable and production-ready code. All releases are made from this branch.
- **Feature Branches**: Create a new branch for each feature or bug fix. Name
- **Development Branch**: A `development` branch can be used as an integration branch for features before they are merged into `main`.
- **Release Branches**: Create a `release` branch when preparing for a new version. This branch is used for final testing and bug fixes before merging into `main`.
- **Hotfix Branches**: For urgent fixes to the production code, create a `hotfix` branch from `main`.
- **Bug Fix Branches**: For non-urgent bug fixes, create a `bugfix` branch from `development`.

## Branch Naming Conventions
- **Main Branch**: `main`
- **Development Branch**: `development`
- **Feature Branches**: `feature/feature-name`
- **Release Branches**: `release/version-number`
- **Hotfix Branches**: `hotfix/issue-description`
- **Bug Fix Branches**: `bugfix/bug-description`
 
## Merging
- **Pull Requests**: Always use pull requests to merge changes into `main` or `development`. This allows for code review and discussion.
- **Squash and Merge**: Use the "squash and merge" strategy to keep the commit history clean.
- **Conflict Resolution**: Resolve any merge conflicts locally before merging. Communicate with team members if necessary.
- **Merge Frequency**: Regularly merge changes from `development` into feature branches to keep them up to date.
- **Final Merge**: When merging a `release` or `hotfix` branch into `main`, also merge it back into `development` to ensure all changes are included.

## Code Reviews
- **Peer Review**: Every pull request must be reviewed by at least one other team member
  - Pull requests are reviewed by the project manager or lead developer
  - Focus on code quality, adherence to coding standards, and potential bugs

## Continuous Integration
- **Automated Testing**: All code changes must pass automated tests before being merged.
- **Build Process**: Ensure that the build process is automated and runs on every commit to
- applied to `main` and `development` branches.

> Make sure to use `moon ci` before any commits to ensure all tests pass and the code is in good shape.
