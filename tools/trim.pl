# Saved Wikipedia answers -> a line per article: asked-for title, real title, Wikidata id, then the useful text as JSON.
# Usage: trim.pl FOLDER ANSWER.gz...
use strict; use warnings; use utf8; use JSON::PP; my $dir=shift; my $js=JSON::PP->new->canonical;
for my $file (@ARGV) { my $raw=`gzip -dc "$file"`; my $q=decode_json($raw)->{query}; my ($b)=$file=~m{([^/]+)\.gz$}; open my $o,">:utf8","$dir/$b.part" or die; my %from; push @{$from{$_->{to}}},$_->{from} for @{$q->{normalized}||[]},@{$q->{redirects}||[]};
for my $p (@{$q->{pages}||[]}) { next unless $p->{revisions}; my $x=$p->{revisions}[0]{slots}{main}{content}; my $t=$p->{title};
  $x=~s/<!--.*?-->//gs; $x=~s{<ref\b[^>]*/>}{}g; $x=~s{<ref\b[^>]*>.*?</ref>}{}gs;
  my ($lead)=$x=~/^(.*?)(?=^==[^=])/ms; $lead//=$x; my %s;
  while ($x=~/^==\s*([^=\n]+?)\s*==[ \t]*\n(.*?)(?=^==[^=]|\z)/gms) { my ($h,$b)=(lc $1,$2); if ($h=~/statistic|career record|appearances/) { $s{stats}.=$b } elsif ($h=~/honou?r|achievement|awards/) { $s{hon}.=$b } # American articles write "Honors"
    if ($h!~/honou?r|achievement|awards/ && $b=~/^===\s*(?:Honou?rs|Achievements|Awards)[^=\n]*===[ \t]*\n(.*?)(?=^===[^=]|\z)/msi) { $s{sub}.=$1 } }
  { my $sub=delete $s{sub}; $s{hon}=$sub if !length($s{hon}//'') && $sub }
  my %seen; for my $n ($t,map{$_,@{$from{$_}||[]}}@{$from{$t}||[]}) { next if $seen{$n}++; print $o join("\t",$n,$t,$p->{pageprops}{wikibase_item}//'',$js->encode({lead=>$lead,%s})),"\n" }
}
close $o; rename "$dir/$b.part","$dir/$b.tsv" }
