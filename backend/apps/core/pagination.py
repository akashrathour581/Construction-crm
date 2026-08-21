from rest_framework.pagination import PageNumberPagination


class StandardPagination(PageNumberPagination):
    """
    Page-number pagination matching what the frontend's `toPage()` expects.

    `page_size` is client-controlled because the UI lets the user pick 10/25/50/100, but
    it is capped so a stray request cannot ask for the whole table.
    """

    page_size = 25
    page_size_query_param = "page_size"
    max_page_size = 200


class LargePagination(StandardPagination):
    """For option/picker endpoints that legitimately need the full list."""

    page_size = 200
    max_page_size = 500
