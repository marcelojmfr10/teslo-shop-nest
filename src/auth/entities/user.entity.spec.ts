import { User } from './user.entity';

describe('User Entity', () => {
  it('should create an User Instance', () => {
    const user = new User();

    expect(user).toBeInstanceOf(User);
  });
});
