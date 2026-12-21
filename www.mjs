export default {
  fetch(request) {
    const url = new URL(request.url);
    url.protocol = 'https:';
    url.host = 'jumbify.com';
    return Response.redirect(url, 308);
  }
};
