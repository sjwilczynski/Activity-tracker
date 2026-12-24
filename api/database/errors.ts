export class ActivityNotFoundError extends Error {
  constructor(activityId: string) {
    super(`Unable to find activity with id ${activityId}`);
    this.name = "ActivityNotFoundError";
  }
}

export class CategoryNotFoundError extends Error {
  constructor(categoryId: string) {
    super(`Unable to find category with id ${categoryId}`);
    this.name = "CategoryNotFoundError";
  }
}
