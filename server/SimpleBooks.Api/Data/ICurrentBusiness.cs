namespace SimpleBooks.Api.Data;

// The business of whoever is signed in, or null when nobody is
public interface ICurrentBusiness
{
    Guid? Id { get; }
}
